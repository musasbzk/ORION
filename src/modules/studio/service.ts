import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  aiModels,
  studioTemplates,
  type AIModel,
  type StudioTemplate,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { moderatePrompt, type ModerationResult } from "@/lib/moderation";
import {
  createAITask,
  estimateTaskCost,
} from "@/modules/ai/service";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";
import {
  STUDIO_BLOCKS,
  sanitizeBlocks,
  type StudioBlock,
  type StudioMode,
} from "./blocks";
import {
  STUDIO_UNAVAILABLE_MODELS,
  adaptersForMode,
  getStudioAdapter,
  type AdapterBuildResult,
  type StudioModelAdapter,
  type StudioUnavailableModel,
} from "./adapters";

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */

export interface StudioCatalogModel {
  provider: string;
  modelId: string;
  label: string;
  mode: StudioMode;
  note: string;
  supportedBlocks: string[];
  aspectRatios: string[];
  defaultAspectRatio: string;
  duration: StudioModelAdapter["duration"] | null;
  negativeStrategy: StudioModelAdapter["negativeStrategy"];
  /** Modelo cadastrado, ativo e não depreciado. */
  modelAvailable: boolean;
  /** Pode ser usado agora. */
  available: boolean;
  unavailableReason: string | null;
  /** Aviso de endpoint ainda não validado contra a API real. */
  verificationNote: string | null;
}

export interface StudioCatalog {
  blocks: StudioBlock[];
  models: StudioCatalogModel[];
  unavailableModels: StudioUnavailableModel[];
}

function modelKey(provider: string, modelId: string): string {
  return `${provider}/${modelId}`;
}

async function loadModelIndex(db: Database): Promise<Map<string, AIModel>> {
  const models = await db.select().from(aiModels);
  return new Map(models.map((m) => [modelKey(m.provider, m.modelId), m]));
}

/** Catálogo completo: blocos + modelos selecionáveis + exclusões justificadas. */
export async function getStudioCatalog(db: Database): Promise<StudioCatalog> {
  const index = await loadModelIndex(db);

  const models: StudioCatalogModel[] = adaptersForMode("image")
    .concat(adaptersForMode("video"))
    .map((adapter) => {
      const model = index.get(modelKey(adapter.provider, adapter.modelId));
      const modelAvailable = Boolean(model && model.isActive && !model.isDeprecated);
      return {
        provider: adapter.provider,
        modelId: adapter.modelId,
        label: adapter.label,
        mode: adapter.mode,
        note: adapter.note,
        supportedBlocks: adapter.supportedBlocks,
        aspectRatios: adapter.aspectRatios,
        defaultAspectRatio: adapter.defaultAspectRatio,
        duration: adapter.duration ?? null,
        negativeStrategy: adapter.negativeStrategy,
        modelAvailable,
        available: modelAvailable,
        unavailableReason: modelAvailable
          ? null
          : "Modelo não está ativo no catálogo de IA.",
        verificationNote: model?.verificationNote ?? null,
      };
    });

  return {
    blocks: [...STUDIO_BLOCKS],
    models,
    unavailableModels: [...STUDIO_UNAVAILABLE_MODELS],
  };
}

/* ------------------------------------------------------------------ */
/* Preview / montagem do prompt                                        */
/* ------------------------------------------------------------------ */

export interface StudioPreviewInput {
  mode: StudioMode;
  provider: string;
  modelId: string;
  blocks: unknown;
}

interface StudioConfigResult {
  adapter: StudioModelAdapter;
  model: AIModel | null;
  modelAvailable: boolean;
  blocks: Record<string, unknown>;
  built: AdapterBuildResult;
  estimatedCredits: number;
  moderation: ModerationResult;
}

async function resolveAdapter(mode: StudioMode, provider: string, modelId: string) {
  const adapter = getStudioAdapter(provider, modelId);
  if (!adapter) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Modelo ${provider}/${modelId} não é suportado pelo Studio Universal.`,
    );
  }
  if (adapter.mode !== mode) {
    throw new AppError(
      "VALIDATION_ERROR",
      `${adapter.label} é um modelo de ${adapter.mode === "image" ? "imagem" : "vídeo"} e não pode ser usado no modo ${mode}.`,
    );
  }
  return adapter;
}

async function computeConfig(
  db: Database,
  input: StudioPreviewInput,
): Promise<StudioConfigResult> {
  const adapter = await resolveAdapter(input.mode, input.provider, input.modelId);
  const index = await loadModelIndex(db);
  const model = index.get(modelKey(input.provider, input.modelId)) ?? null;
  const modelAvailable = Boolean(model && model.isActive && !model.isDeprecated);

  const blocks = sanitizeBlocks(input.mode, input.blocks);
  const built = adapter.build(blocks);

  let estimatedCredits = 0;
  if (modelAvailable) {
    const operation = adapter.taskType === "video_generate" ? "video_generate" : "generate";
    const estimate = await estimateTaskCost(
      db,
      input.provider,
      input.modelId,
      operation,
      built.params,
    );
    estimatedCredits = estimate.estimatedCredits;
  }

  const moderation = moderatePrompt(built.prompt);

  return { adapter, model, modelAvailable, blocks, built, estimatedCredits, moderation };
}

export interface StudioPreview extends AdapterBuildResult {
  mode: StudioMode;
  provider: string;
  modelId: string;
  modelLabel: string;
  modelAvailable: boolean;
  unavailableReason: string | null;
  verificationNote: string | null;
  blocks: Record<string, unknown>;
  estimatedCredits: number;
  moderation: ModerationResult;
}

/** Monta o prompt/params sem criar tarefa nem debitar créditos. */
export async function buildStudioPreview(
  db: Database,
  input: StudioPreviewInput,
): Promise<StudioPreview> {
  const config = await computeConfig(db, input);

  const warnings = [...config.built.warnings];
  if (!config.modelAvailable) {
    warnings.push("O modelo não está ativo no catálogo; a geração está indisponível.");
  }
  if (!config.moderation.allowed) {
    warnings.push(
      `O prompt foi sinalizado pela moderação (${config.moderation.flags.join(", ")}). A geração será bloqueada.`,
    );
  }

  return {
    mode: input.mode,
    provider: config.adapter.provider,
    modelId: config.adapter.modelId,
    modelLabel: config.adapter.label,
    modelAvailable: config.modelAvailable,
    unavailableReason: config.modelAvailable
      ? null
      : "Modelo não está ativo no catálogo de IA.",
    verificationNote: config.model?.verificationNote ?? null,
    blocks: config.blocks,
    prompt: config.built.prompt,
    negativePrompt: config.built.negativePrompt,
    params: config.built.params,
    warnings,
    usedBlocks: config.built.usedBlocks,
    ignoredBlocks: config.built.ignoredBlocks,
    aspectRatio: config.built.aspectRatio,
    duration: config.built.duration,
    estimatedCredits: config.estimatedCredits,
    moderation: config.moderation,
  };
}

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

export interface StudioTemplateContext {
  organizationId: string;
  userId: string;
  ip?: string | null;
}

export interface StudioTemplateView extends StudioTemplate {
  modelAvailable: boolean;
  verificationNote: string | null;
}

export interface CreateStudioTemplateInput {
  name: string;
  description?: string | null;
  mode: StudioMode;
  provider: string;
  modelId: string;
  blocks: unknown;
}

export interface UpdateStudioTemplateInput {
  name?: string;
  description?: string | null;
  mode?: StudioMode;
  provider?: string;
  modelId?: string;
  blocks?: unknown;
}

function assertName(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError("VALIDATION_ERROR", "Informe um nome para o template.");
  }
  const name = value.trim();
  if (name.length > 80) {
    throw new AppError("VALIDATION_ERROR", "O nome do template deve ter no máximo 80 caracteres.");
  }
  return name;
}

function normalizeDescription(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new AppError("VALIDATION_ERROR", "Descrição inválida.");
  }
  const description = value.trim();
  if (description.length === 0) return null;
  if (description.length > 300) {
    throw new AppError("VALIDATION_ERROR", "A descrição deve ter no máximo 300 caracteres.");
  }
  return description;
}

function normalizeMode(value: unknown): StudioMode {
  if (value !== "image" && value !== "video") {
    throw new AppError("VALIDATION_ERROR", "Modo inválido: use image ou video.");
  }
  return value;
}

async function requireTemplate(
  db: Database,
  organizationId: string,
  templateId: string,
): Promise<StudioTemplate> {
  const rows = await db
    .select()
    .from(studioTemplates)
    .where(
      and(
        eq(studioTemplates.id, templateId),
        eq(studioTemplates.organizationId, organizationId),
        isNull(studioTemplates.deletedAt),
      ),
    )
    .limit(1);

  if (rows.length === 0) {
    throw new AppError("NOT_FOUND", "Template não encontrado.");
  }
  const template = rows[0];
  if (!template) throw new AppError("NOT_FOUND", "Template não encontrado.");
  return template;
}

async function toView(
  db: Database,
  template: StudioTemplate,
  index?: Map<string, AIModel>,
): Promise<StudioTemplateView> {
  const models = index ?? (await loadModelIndex(db));
  const model = models.get(modelKey(template.provider, template.modelId));
  return {
    ...template,
    modelAvailable: Boolean(model && model.isActive && !model.isDeprecated),
    verificationNote: model?.verificationNote ?? null,
  };
}

export async function createStudioTemplate(
  db: Database,
  context: StudioTemplateContext,
  input: CreateStudioTemplateInput,
): Promise<StudioTemplateView> {
  const name = assertName(input.name);
  const description = normalizeDescription(input.description);
  const mode = normalizeMode(input.mode);
  const config = await computeConfig(db, {
    mode,
    provider: input.provider,
    modelId: input.modelId,
    blocks: input.blocks,
  });

  if (!config.modelAvailable) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Não é possível salvar um template com modelo inativo no catálogo.",
    );
  }

  const template: StudioTemplate = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    name,
    description,
    mode,
    provider: config.adapter.provider,
    modelId: config.adapter.modelId,
    blocks: config.blocks,
    params: config.built.params as Record<string, unknown>,
    promptPreview: config.built.prompt,
    usageCount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(studioTemplates).values(template);
  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.studioTemplateCreated,
    entityType: "studio_template",
    entityId: template.id,
    metadata: { mode, provider: template.provider, modelId: template.modelId },
    ip: context.ip ?? null,
  });
  logger.info("studio.template_created", {
    templateId: template.id,
    organizationId: context.organizationId,
  });

  return toView(db, template);
}

export async function listStudioTemplates(
  db: Database,
  organizationId: string,
  options: { mode?: StudioMode; limit?: number; offset?: number } = {},
): Promise<{ templates: StudioTemplateView[]; total: number }> {
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);

  const conditions = [
    eq(studioTemplates.organizationId, organizationId),
    isNull(studioTemplates.deletedAt),
  ];
  if (options.mode) conditions.push(eq(studioTemplates.mode, options.mode));

  const rows = await db
    .select()
    .from(studioTemplates)
    .where(and(...conditions))
    .orderBy(desc(studioTemplates.updatedAt))
    .limit(limit)
    .offset(offset);

  const all = await db
    .select({ id: studioTemplates.id })
    .from(studioTemplates)
    .where(and(...conditions));

  const index = await loadModelIndex(db);
  return {
    templates: await Promise.all(rows.map((row) => toView(db, row, index))),
    total: all.length,
  };
}

export async function getStudioTemplate(
  db: Database,
  organizationId: string,
  templateId: string,
): Promise<StudioTemplateView> {
  const template = await requireTemplate(db, organizationId, templateId);
  return toView(db, template);
}

export async function updateStudioTemplate(
  db: Database,
  context: StudioTemplateContext,
  templateId: string,
  input: UpdateStudioTemplateInput,
): Promise<StudioTemplateView> {
  const current = await requireTemplate(db, context.organizationId, templateId);

  const mode = input.mode !== undefined ? normalizeMode(input.mode) : current.mode;
  const provider = input.provider ?? current.provider;
  const modelId = input.modelId ?? current.modelId;
  const rawBlocks = input.blocks !== undefined ? input.blocks : current.blocks;
  const name = input.name !== undefined ? assertName(input.name) : current.name;
  const description =
    input.description !== undefined ? normalizeDescription(input.description) : current.description;

  const config = await computeConfig(db, { mode, provider, modelId, blocks: rawBlocks });
  if (!config.modelAvailable) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Não é possível salvar um template com modelo inativo no catálogo.",
    );
  }

  const updatedAt = new Date();
  await db
    .update(studioTemplates)
    .set({
      name,
      description,
      mode,
      provider: config.adapter.provider,
      modelId: config.adapter.modelId,
      blocks: config.blocks,
      params: config.built.params as Record<string, unknown>,
      promptPreview: config.built.prompt,
      updatedAt,
    })
    .where(
      and(
        eq(studioTemplates.id, templateId),
        eq(studioTemplates.organizationId, context.organizationId),
      ),
    );

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.studioTemplateUpdated,
    entityType: "studio_template",
    entityId: templateId,
    metadata: { mode, provider: config.adapter.provider, modelId: config.adapter.modelId },
    ip: context.ip ?? null,
  });

  return getStudioTemplate(db, context.organizationId, templateId);
}

export async function deleteStudioTemplate(
  db: Database,
  context: StudioTemplateContext,
  templateId: string,
): Promise<void> {
  await requireTemplate(db, context.organizationId, templateId);

  await db
    .update(studioTemplates)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(studioTemplates.id, templateId),
        eq(studioTemplates.organizationId, context.organizationId),
      ),
    );

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.studioTemplateDeleted,
    entityType: "studio_template",
    entityId: templateId,
    metadata: {},
    ip: context.ip ?? null,
  });
  logger.info("studio.template_deleted", {
    templateId,
    organizationId: context.organizationId,
  });
}

/* ------------------------------------------------------------------ */
/* Geração                                                             */
/* ------------------------------------------------------------------ */

export interface GenerateFromStudioInput extends StudioPreviewInput {
  /** Template usado como base; incrementa usageCount quando informado. */
  templateId?: string | null;
}

export interface GenerateFromStudioResult {
  taskId: string;
  type: "image_generate" | "video_generate";
  provider: string;
  modelId: string;
  estimatedCredits: number;
  preview: StudioPreview;
}

export async function generateFromStudio(
  db: Database,
  context: StudioTemplateContext,
  input: GenerateFromStudioInput,
): Promise<GenerateFromStudioResult> {
  const preview = await buildStudioPreview(db, input);

  if (!preview.modelAvailable) {
    throw new AppError("VALIDATION_ERROR", "O modelo selecionado não está ativo no catálogo.");
  }
  if (!preview.moderation.allowed) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Prompt bloqueado pela moderação: ${preview.moderation.flags.join(", ")}.`,
    );
  }
  if (!preview.prompt.trim()) {
    throw new AppError("VALIDATION_ERROR", "Preencha ao menos um bloco para gerar o prompt.");
  }

  if (input.templateId) {
    const template = await requireTemplate(db, context.organizationId, input.templateId);
    if (template.provider !== preview.provider || template.modelId !== preview.modelId) {
      throw new AppError(
        "VALIDATION_ERROR",
        "O template informado não corresponde ao modelo selecionado.",
      );
    }
  }

  const { task, estimatedCredits } = await createAITask(db, {
    organizationId: context.organizationId,
    userId: context.userId,
    type: preview.mode === "video" ? "video_generate" : "image_generate",
    provider: preview.provider,
    model: preview.modelId,
    inputParams: preview.params,
    ip: context.ip ?? null,
  });

  if (input.templateId) {
    await db
      .update(studioTemplates)
      .set({ usageCount: sql`${studioTemplates.usageCount} + 1` })
      .where(
        and(
          eq(studioTemplates.id, input.templateId),
          eq(studioTemplates.organizationId, context.organizationId),
        ),
      );
  }

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.studioGenerated,
    entityType: "ai_task",
    entityId: task.id,
    metadata: {
      mode: preview.mode,
      provider: preview.provider,
      modelId: preview.modelId,
      templateId: input.templateId ?? null,
      estimatedCredits,
    },
    ip: context.ip ?? null,
  });

  return {
    taskId: task.id,
    type: preview.mode === "video" ? "video_generate" : "image_generate",
    provider: preview.provider,
    modelId: preview.modelId,
    estimatedCredits,
    preview,
  };
}
