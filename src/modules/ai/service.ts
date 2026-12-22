import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  aiTasks,
  assets,
  aiModels,
  providerCosts,
  type AITask,
  type NewAITask,
  type Asset,
  type NewAsset,
  type AIModel,
  type ProviderCost,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";
import { debitCredits, getCreditBalance, refundCredits } from "@/modules/billing/credits";
import { providerRegistry, type AIProvider, type TaskInput, type TaskResult, type TaskHandle, type ProviderError } from "./providers";
import { createFalProvider } from "./fal";
import { createGoogleProvider } from "./google";
import { createOpenAIProvider } from "./openai";
import { createNvidiaProvider } from "./nvidia";
import { detectFileType, saveUpload } from "@/lib/storage";

/** Inicializa o registry com provedores disponíveis. */
export function initializeAIProviders() {
  providerRegistry.register(createFalProvider());
  if (process.env.GOOGLE_API_KEY?.trim()) providerRegistry.register(createGoogleProvider());
  if (process.env.OPENAI_API_KEY?.trim()) providerRegistry.register(createOpenAIProvider());
  if (process.env.NVIDIA_API_KEY?.trim()) providerRegistry.register(createNvidiaProvider());
}

let providersInitialized = false;

/**
 * Garante que o registry tenha os provedores mesmo quando a rota é executada
 * sem passar pelo bootstrap do worker. Sem isso, `createAITask` respondia
 * "Provedor fal não configurado" em qualquer primeira requisição do processo.
 */
function ensureProvidersInitialized(): void {
  if (providersInitialized) return;
  initializeAIProviders();
  providersInitialized = true;
}

/** Mantém o catálogo do banco alinhado aos modelos realmente configurados. */
async function ensureConfiguredModels(db: Database): Promise<void> {
  ensureProvidersInitialized();
  for (const provider of providerRegistry.listAll()) {
    if (provider.name === "fal") continue; // catálogo Fal já vem do seed
    for (const model of provider.supportedModels) {
      await db.insert(aiModels).values({
        id: newId(),
        provider: model.provider,
        modelId: model.modelId,
        name: model.name,
        type: model.type as AIModel["type"],
        capabilities: model.capabilities,
        inputSchema: model.inputSchema,
        maxResolution: model.maxResolution,
        supportedAspectRatios: model.supportedAspectRatios ?? [],
      }).onConflictDoNothing();
    }
  }
}

/** URLs relativas (ex.: `/api/files/...`) viram absolutas usando APP_URL. */
function absolutizeTaskInput(input: TaskInput): TaskInput {
  const base = process.env.APP_URL?.trim().replace(/\/$/, "");
  if (!base) return input;

  const normalize = (value: unknown): unknown =>
    typeof value === "string" && value.startsWith("/") ? `${base}${value}` : value;

  const next: TaskInput = { ...input };
  for (const key of ["imageUrl", "videoUrl", "audioUrl", "maskUrl"] as const) {
    next[key] = normalize(next[key]) as string | undefined;
  }
  if (Array.isArray(next.imageUrls)) {
    next.imageUrls = next.imageUrls.map((url) => normalize(url) as string);
  }
  return next;
}

export interface CreateTaskInput {
  organizationId: string;
  userId: string;
  type: AITask["type"];
  provider: string;
  model: string;
  inputParams: TaskInput;
  ip?: string | null;
}

export interface TaskWithDetails extends AITask {
  modelSpec?: AIModel;
  costSpec?: ProviderCost;
}

/** Cria uma nova tarefa de IA com reserva de créditos. */
export async function createAITask(
  db: Database,
  input: CreateTaskInput,
): Promise<{ task: AITask; estimatedCredits: number }> {
  const { organizationId, userId, type, provider, model, inputParams, ip } = input;

  if (provider === "fal" && model === "fal-ai/flux-pro") {
    throw new AppError("NOT_FOUND", "FLUX Pro legado foi descontinuado pela fal.ai. Escolha FLUX Pro Ultra.");
  }

  ensureProvidersInitialized();
  await ensureConfiguredModels(db);

  // Verifica se o modelo existe e está ativo
  const modelSpec = await db
    .select()
    .from(aiModels)
    .where(and(eq(aiModels.provider, provider), eq(aiModels.modelId, model), eq(aiModels.isActive, true)))
    .limit(1);

  if (modelSpec.length === 0) {
    throw new AppError("NOT_FOUND", `Modelo ${provider}/${model} não encontrado ou inativo`);
  }

  // Verifica provedor
  const aiProvider = providerRegistry.get(provider);
  if (!aiProvider) {
    throw new AppError("NOT_FOUND", `Provedor ${provider} não configurado`);
  }

  // Valida entrada
  const normalizedInput = absolutizeTaskInput(inputParams);
  const validation = aiProvider.validateInput(model, normalizedInput);
  if (!validation.valid) {
    throw new AppError("VALIDATION_ERROR", validation.errors?.join(", ") ?? "Entrada inválida");
  }

  // Estima custo
  const estimatedCredits = aiProvider.estimateCost(model, validation.normalized);

  if (estimatedCredits <= 0) {
    throw new AppError("VALIDATION_ERROR", "Não foi possível estimar o custo da tarefa");
  }

  // Verifica saldo de créditos
  const balance = await getCreditBalance(db, organizationId);
  if (balance.balance < estimatedCredits) {
    throw new AppError("INSUFFICIENT_CREDITS", `Créditos insuficientes. Saldo: ${balance.balance}, Necessário: ${estimatedCredits}`);
  }

  // Cria tarefa com status pending
  const taskId = newId();
  const taskData: NewAITask = {
    id: taskId,
    organizationId,
    userId,
    type,
    status: "pending",
    provider,
    model,
    inputParams: validation.normalized,
    estimatedCredits,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  await db.insert(aiTasks).values(taskData);

  // Reserva os créditos (débito imediato com idempotencyKey)
  const idempotencyKey = `ai_task:${taskId}`;
  const debitResult = await debitCredits(db, {
    organizationId,
    type: "purchase",
    amount: estimatedCredits,
    description: `Reserva: ${type} (${provider}/${model})`,
    referenceId: taskId,
    referenceType: "ai_task",
    idempotencyKey,
    actorUserId: userId,
    ip,
    metadata: { taskType: type, model: `${provider}/${model}` },
  });

  if (!debitResult.success) {
    // Rollback: remove a tarefa se não conseguiu reservar créditos
    await db.delete(aiTasks).where(eq(aiTasks.id, taskId));
    throw new AppError("INSUFFICIENT_CREDITS", debitResult.error ?? "Falha ao reservar créditos");
  }

  await insertAuditLog(db, {
    organizationId,
    actorUserId: userId,
    action: AUDIT_ACTIONS.aiTaskCreated,
    entityType: "ai_task",
    entityId: taskId,
    metadata: { type, provider, model, estimatedCredits },
    ip,
  });

  const createdTask = { ...taskData, actualCredits: null, externalId: null, externalStatus: null, resultAssets: [], errorCode: null, errorMessage: null, startedAt: null, completedAt: null } as AITask;
  return { task: createdTask, estimatedCredits };
}

/** Enfileira a tarefa para execução (chamada pelo worker). */
export async function queueAITask(db: Database, taskId: string): Promise<void> {
  ensureProvidersInitialized();
  const task = await db.select().from(aiTasks).where(eq(aiTasks.id, taskId)).limit(1);
  if (task.length === 0) throw new AppError("NOT_FOUND", "Tarefa não encontrada");

  const t = task[0]!;
  if (t.status !== "pending") throw new AppError("CONFLICT", `Tarefa não está pendente (status: ${t.status})`);

  const aiProvider = providerRegistry.get(t.provider);
  if (!aiProvider) throw new AppError("NOT_FOUND", `Provedor ${t.provider} não configurado`);

  // Atualiza para queued
  await db
    .update(aiTasks)
    .set({ status: "queued", updatedAt: new Date() })
    .where(eq(aiTasks.id, taskId));

  // Submete ao provedor
  const handle = await aiProvider.submit(t.model, t.inputParams as TaskInput);

  await db
    .update(aiTasks)
    .set({
      status: "running",
      externalId: handle.externalId,
      externalStatus: "submitted",
      startedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(aiTasks.id, taskId));

  if (handle.immediateResult) {
    await completeAITask(db, taskId, { status: "succeeded", result: handle.immediateResult });
  }

  logger.info("ai.task.queued", { taskId, provider: t.provider, model: t.model, externalId: handle.externalId });
}

/** Processa o resultado de uma tarefa (chamada pelo worker após polling ou webhook). */
export async function completeAITask(
  db: Database,
  taskId: string,
  result: { status: "running" | "succeeded" | "failed"; result?: TaskResult; error?: ProviderError },
): Promise<void> {
  if (result.status === "running") return;
  const task = await db.select().from(aiTasks).where(eq(aiTasks.id, taskId)).limit(1);
  if (task.length === 0) throw new AppError("NOT_FOUND", "Tarefa não encontrada");

  const t = task[0]!;
  if (t.status === "succeeded" || t.status === "failed" || t.status === "canceled") {
    logger.warn("ai.task.already_finalized", { taskId, currentStatus: t.status });
    return;
  }

  if (result.status === "succeeded" && result.result) {
    const { assets: rawAssets, creditsUsed, providerMetadata } = result.result;
    const resultAssets = [] as typeof rawAssets;
    for (const asset of rawAssets) {
      if (!asset.url.startsWith("data:image/")) {
        resultAssets.push(asset);
        continue;
      }
      const match = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(asset.url);
      if (!match) throw new Error("Imagem em base64 inválida");
      const buffer = Buffer.from(match[2]!, "base64");
      const fileType = detectFileType(buffer, "image");
      if (!fileType || buffer.length > 10 * 1024 * 1024) throw new Error("Imagem gerada inválida ou maior que 10 MB");
      const saved = await saveUpload({ organizationId: t.organizationId, kind: "image", buffer, mimeType: fileType.mimeType, ext: fileType.ext });
      resultAssets.push({ ...asset, url: saved.url, mimeType: saved.mimeType, fileSizeBytes: saved.sizeBytes, metadata: { ...asset.metadata, storagePath: saved.key } });
    }
    const actualCredits = creditsUsed ?? t.estimatedCredits;

    // Se custo real diferente do estimado, ajusta
    let creditAdjustment = 0;
    if (actualCredits !== t.estimatedCredits) {
      creditAdjustment = t.estimatedCredits - actualCredits;
      if (creditAdjustment > 0) {
        // Devolve diferença
        await refundCredits(db, {
          organizationId: t.organizationId,
          amount: creditAdjustment,
          description: `Ajuste de custo: ${t.type} (${t.provider}/${t.model})`,
          referenceId: t.id,
          referenceType: "ai_task",
          idempotencyKey: `ai_task_adjustment:${taskId}:refund`,
          actorUserId: t.userId,
          metadata: { estimated: t.estimatedCredits, actual: actualCredits },
        });
      } else if (creditAdjustment < 0) {
        // Cobra diferença adicional
        await debitCredits(db, {
          organizationId: t.organizationId,
          type: "purchase",
          amount: -creditAdjustment,
          description: `Ajuste de custo adicional: ${t.type} (${t.provider}/${t.model})`,
          referenceId: t.id,
          referenceType: "ai_task",
          idempotencyKey: `ai_task_adjustment:${taskId}:additional`,
          actorUserId: t.userId,
          metadata: { estimated: t.estimatedCredits, actual: actualCredits },
        });
      }
    }

    // Cria assets no banco
    const assetIds: string[] = [];
    for (const asset of resultAssets) {
      const assetId = newId();
      await db.insert(assets).values({
        id: assetId,
        organizationId: t.organizationId,
        userId: t.userId,
        taskId: t.id,
        kind: asset.mimeType.startsWith("video/") ? "video" : asset.mimeType.startsWith("audio/") ? "audio" : "image",
        mimeType: asset.mimeType,
        url: asset.url,
        storagePath: typeof asset.metadata?.storagePath === "string" ? asset.metadata.storagePath : null,
        width: asset.width,
        height: asset.height,
        durationSeconds: asset.durationSeconds,
        fileSizeBytes: asset.fileSizeBytes,
        prompt: t.inputParams.prompt as string | undefined,
        negativePrompt: t.inputParams.negativePrompt as string | undefined,
        model: `${t.provider}/${t.model}`,
        parameters: t.inputParams,
        creditsCost: actualCredits,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as NewAsset);
      assetIds.push(assetId);
    }

    // Atualiza tarefa
    await db
      .update(aiTasks)
      .set({
        status: "succeeded",
        actualCredits,
        externalStatus: "completed",
        resultAssets: resultAssets,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(aiTasks.id, taskId));

    await insertAuditLog(db, {
      organizationId: t.organizationId,
      actorUserId: t.userId,
      action: AUDIT_ACTIONS.userLoggedIn, // ai:task_succeeded
      entityType: "ai_task",
      entityId: taskId,
      metadata: { type: t.type, provider: t.provider, model: t.model, actualCredits, assetCount: assetIds.length },
    });

    logger.info("ai.task.succeeded", { taskId, actualCredits, assetCount: assetIds.length });
  } else {
    // Falha - estorna os créditos reservados
    await refundCredits(db, {
      organizationId: t.organizationId,
      amount: t.estimatedCredits,
      description: `Estorno: falha em ${t.type} (${t.provider}/${t.model})`,
      referenceId: t.id,
      referenceType: "ai_task",
      idempotencyKey: `ai_task_refund:${taskId}`,
      actorUserId: t.userId,
      metadata: { errorCode: result.error?.code, errorMessage: result.error?.message },
    });

    await db
      .update(aiTasks)
      .set({
        status: "failed",
        externalStatus: "failed",
        errorCode: result.error?.code ?? "UNKNOWN",
        errorMessage: result.error?.message ?? "Erro desconhecido",
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(aiTasks.id, taskId));

    await insertAuditLog(db, {
      organizationId: t.organizationId,
      actorUserId: t.userId,
      action: AUDIT_ACTIONS.userLoggedIn, // ai:task_failed
      entityType: "ai_task",
      entityId: taskId,
      metadata: { type: t.type, provider: t.provider, model: t.model, error: result.error },
    });

    logger.warn("ai.task.failed", { taskId, error: result.error });
  }
}

/** Lista tarefas da organização com paginação. */
export async function listAITasks(
  db: Database,
  organizationId: string,
  options: { status?: AITask["status"]; type?: AITask["type"]; limit?: number; offset?: number } = {},
): Promise<{ tasks: AITask[]; total: number }> {
  const { status, type, limit = 20, offset = 0 } = options;

  const conditions = [eq(aiTasks.organizationId, organizationId)];
  if (status) conditions.push(eq(aiTasks.status, status));
  if (type) conditions.push(eq(aiTasks.type, type));

  const [tasks, totalResult] = await Promise.all([
    db
      .select()
      .from(aiTasks)
      .where(and(...conditions))
      .orderBy(desc(aiTasks.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(aiTasks)
      .where(and(...conditions)),
  ]);

  return { tasks, total: totalResult[0]?.count ?? 0 };
}

/** Obtém detalhes de uma tarefa. */
export async function getAITask(db: Database, organizationId: string, taskId: string): Promise<TaskWithDetails | null> {
  const result = await db
    .select()
    .from(aiTasks)
    .where(and(eq(aiTasks.id, taskId), eq(aiTasks.organizationId, organizationId)))
    .limit(1);

  if (result.length === 0) return null;

  const task = result[0]!;
  const modelSpec = await db.select().from(aiModels)
      .where(and(eq(aiModels.provider, task.provider), eq(aiModels.modelId, task.model)))
      .limit(1);
  const costSpec = await db.select().from(providerCosts)
      .where(and(
        eq(providerCosts.provider, task.provider),
        eq(providerCosts.modelId, task.model),
        eq(providerCosts.operation, task.type),
        eq(providerCosts.isActive, true),
      ))
      .orderBy(desc(providerCosts.validFrom))
      .limit(1);
  return { ...task, modelSpec: modelSpec[0], costSpec: costSpec[0] };
}

/** Lista assets da organização. */
export async function listAssets(
  db: Database,
  organizationId: string,
  options: { kind?: Asset["kind"]; taskId?: string; limit?: number; offset?: number; favorite?: boolean } = {},
): Promise<{ assets: Asset[]; total: number }> {
  const { kind, taskId, limit = 20, offset = 0, favorite } = options;

  const conditions = [eq(assets.organizationId, organizationId)];
  if (kind) conditions.push(eq(assets.kind, kind));
  if (taskId) conditions.push(eq(assets.taskId, taskId));
  if (favorite) conditions.push(eq(assets.isFavorite, true));

  const [assetList, totalResult] = await Promise.all([
    db
      .select()
      .from(assets)
      .where(and(...conditions))
      .orderBy(desc(assets.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(assets)
      .where(and(...conditions)),
  ]);

  return { assets: assetList, total: totalResult[0]?.count ?? 0 };
}

/** Busca um asset da organização (usado pelo Studio/editor ao receber `asset=<id>`). */
export async function getAsset(
  db: Database,
  organizationId: string,
  assetId: string,
): Promise<Asset> {
  const rows = await db
    .select()
    .from(assets)
    .where(and(eq(assets.id, assetId), eq(assets.organizationId, organizationId)))
    .limit(1);

  const asset = rows[0];
  if (!asset) throw new AppError("NOT_FOUND", "Asset não encontrado");
  return asset;
}

/** Alterna favorito de um asset. */
export async function toggleAssetFavorite(db: Database, organizationId: string, assetId: string, userId: string): Promise<Asset> {
  const asset = await db.select().from(assets).where(and(eq(assets.id, assetId), eq(assets.organizationId, organizationId))).limit(1);
  if (asset.length === 0) throw new AppError("NOT_FOUND", "Asset não encontrado");

  const current = asset[0]!;
  const newValue = !current.isFavorite;

  const updated = await db
    .update(assets)
    .set({ isFavorite: newValue, updatedAt: new Date() })
    .where(eq(assets.id, assetId))
    .returning();

  return updated[0]!;
}

/** Deleta um asset (apenas referência, arquivo no storage precisa limpeza separada). */
export async function deleteAsset(db: Database, organizationId: string, assetId: string, userId: string): Promise<void> {
  const result = await db
    .delete(assets)
    .where(and(eq(assets.id, assetId), eq(assets.organizationId, organizationId)))
    .returning({ id: assets.id });

  if (result.length === 0) throw new AppError("NOT_FOUND", "Asset não encontrado");

  logger.info("asset.deleted", { assetId, userId });
}

/** Lista modelos disponíveis por tipo. */
export async function listAvailableModels(
  db: Database,
  type?: AIModel["type"],
): Promise<AIModel[]> {
  await ensureConfiguredModels(db);
  const conditions = [eq(aiModels.isActive, true), eq(aiModels.isDeprecated, false), ne(aiModels.modelId, "fal-ai/flux-pro")];
  if (type) conditions.push(eq(aiModels.type, type));
  const models = await db.select().from(aiModels).where(and(...conditions)).orderBy(aiModels.provider, aiModels.name);
  return models.filter((model) =>
    Boolean(providerRegistry.getModel(model.provider, model.modelId)) &&
    (model.provider !== "fal" || Boolean(process.env.FAL_KEY?.trim()))
  );
}

/** Obtém custo estimado para uma operação. */
export async function estimateTaskCost(
  db: Database,
  provider: string,
  model: string,
  operation: string,
  input: TaskInput,
): Promise<{ estimatedCredits: number; costSpec?: ProviderCost }> {
  ensureProvidersInitialized();
  const aiProvider = providerRegistry.get(provider);
  if (!aiProvider) throw new AppError("NOT_FOUND", `Provedor ${provider} não configurado`);

  const estimatedCredits = aiProvider.estimateCost(model, absolutizeTaskInput(input));

  const costSpec = await db
    .select()
    .from(providerCosts)
    .where(and(eq(providerCosts.provider, provider), eq(providerCosts.modelId, model), eq(providerCosts.operation, operation), eq(providerCosts.isActive, true)))
    .limit(1);

  return { estimatedCredits, costSpec: costSpec[0] };
}

/** Worker helper: busca próximas tarefas pendentes para processar. */
export async function getPendingTasks(db: Database, limit = 10): Promise<AITask[]> {
  return db
    .select()
    .from(aiTasks)
    .where(and(eq(aiTasks.status, "pending"), isNull(aiTasks.externalId)))
    .orderBy(aiTasks.createdAt)
    .limit(limit);
}

/** Worker helper: busca tarefas em execução para polling. */
export async function getRunningTasks(db: Database, limit = 20): Promise<AITask[]> {
  return db
    .select()
    .from(aiTasks)
    .where(and(eq(aiTasks.status, "running"), isNull(aiTasks.completedAt)))
    .orderBy(aiTasks.startedAt)
    .limit(limit);
}
