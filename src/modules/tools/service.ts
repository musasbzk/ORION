import { and, eq } from "drizzle-orm";
import type { Database } from "@/db/connection";
import { aiModels, assets, type Asset, type AITask } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { moderatePrompt } from "@/lib/moderation";
import { UPLOAD_LIMITS } from "@/lib/storage";
import type { TaskInput } from "@/modules/ai/providers";
import { createAITask, estimateTaskCost } from "@/modules/ai/service";
import {
  getToolDefinition,
  isUploadField,
  type ToolDefinition,
  type ToolField,
  type UploadFieldKind,
} from "./catalog";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ToolValues = Record<string, string | number | boolean | null | undefined>;

export interface ToolRunContext {
  organizationId: string;
  userId: string;
  ip: string | null;
}

export interface ToolCatalogEntry {
  definition: ToolDefinition;
  /** O modelo está cadastrado, ativo e não depreciado? */
  modelAvailable: boolean;
  /** Pode ser usada agora? */
  available: boolean;
  unavailableReason?: string;
  /** Aviso honesto de endpoint ainda não validado contra a API real. */
  verificationNote: string | null;
}

/** Lista as ferramentas com disponibilidade real consultada no banco. */
export async function listToolCatalog(db: Database): Promise<ToolCatalogEntry[]> {
  const models = await db.select().from(aiModels);
  const byKey = new Map(models.map((model) => [`${model.provider}/${model.modelId}`, model]));

  return (await Promise.all(
    (await import("./catalog")).TOOL_DEFINITIONS.map(async (definition) => {
      const model = definition.modelId
        ? byKey.get(`${definition.provider}/${definition.modelId}`)
        : undefined;
      const modelAvailable = Boolean(model && model.isActive && !model.isDeprecated);
      const available = definition.available && modelAvailable;

      let unavailableReason = definition.unavailableReason;
      if (!unavailableReason && !modelAvailable) {
        unavailableReason = "O modelo desta ferramenta não está ativo no catálogo.";
      }

      return {
        definition,
        modelAvailable,
        available,
        unavailableReason,
        verificationNote: model?.verificationNote ?? null,
      } satisfies ToolCatalogEntry;
    }),
  ));
}

function isBlank(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

function numericValue(field: ToolField, raw: unknown): number | undefined {
  if (isBlank(raw)) {
    return field.defaultValue !== undefined ? Number(field.defaultValue) : undefined;
  }
  const value = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(value)) {
    throw new AppError("VALIDATION_ERROR", `${field.label}: informe um número válido.`);
  }
  if (field.min !== undefined && value < field.min) {
    throw new AppError("VALIDATION_ERROR", `${field.label}: mínimo ${field.min}.`);
  }
  if (field.max !== undefined && value > field.max) {
    throw new AppError("VALIDATION_ERROR", `${field.label}: máximo ${field.max}.`);
  }
  return value;
}

interface PrepareOptions {
  /** Em estimativa não exigimos upload (o usuário ainda pode não ter enviado). */
  requireUploads: boolean;
}

interface PreparedInput {
  inputParams: TaskInput;
  uploads: Asset[];
}

/** Constrói e valida os parâmetros de uma ferramenta. Toda regra fica aqui. */
export async function prepareToolInput(
  db: Database,
  context: ToolRunContext,
  definition: ToolDefinition,
  values: ToolValues,
  options: PrepareOptions,
): Promise<PreparedInput> {
  const inputParams: TaskInput = {};
  const uploads: Asset[] = [];
  const promptParts: string[] = [];

  for (const field of definition.fields) {
    const raw = values[field.key];

    if (isUploadField(field)) {
      const kind = field.type as UploadFieldKind;

      if (isBlank(raw)) {
        if (options.requireUploads) {
          if (field.required) {
            throw new AppError("VALIDATION_ERROR", `${field.label} é obrigatório.`);
          }
          continue;
        }
        // Em estimativa o arquivo ainda pode não ter sido enviado.
        inputParams[field.key] = "https://upload.invalid/estimativa";
        continue;
      }

      if (typeof raw !== "string" || !UUID_REGEX.test(raw)) {
        throw new AppError(
          "VALIDATION_ERROR",
          `${field.label}: envie o arquivo pela plataforma (upload).`,
        );
      }

      if (!options.requireUploads) {
        inputParams[field.key] = "https://upload.invalid/estimativa";
        continue;
      }

      const found = await db
        .select()
        .from(assets)
        .where(
          and(
            eq(assets.id, raw),
            eq(assets.organizationId, context.organizationId),
            eq(assets.kind, kind),
          ),
        )
        .limit(1);

      const asset = found[0];
      if (!asset) {
        throw new AppError("VALIDATION_ERROR", `${field.label}: arquivo não encontrado.`);
      }

      const fieldLimit = (field.maxSizeMb ?? 10) * 1024 * 1024;
      const limit = Math.min(fieldLimit, UPLOAD_LIMITS[kind]);
      if (typeof asset.fileSizeBytes === "number" && asset.fileSizeBytes > limit) {
        throw new AppError(
          "VALIDATION_ERROR",
          `${field.label} excede o limite de ${Math.round(limit / (1024 * 1024))} MB.`,
        );
      }

      if (
        kind === "video" &&
        definition.maxDurationSeconds &&
        typeof asset.durationSeconds === "number" &&
        asset.durationSeconds > definition.maxDurationSeconds
      ) {
        throw new AppError(
          "VALIDATION_ERROR",
          `${field.label} excede ${definition.maxDurationSeconds}s.`,
        );
      }

      inputParams[field.key] = asset.url;
      if (kind === "video" && typeof asset.durationSeconds === "number") {
        inputParams.duration = asset.durationSeconds;
      }
      uploads.push(asset);
      continue;
    }

    if (field.type === "checkbox") {
      inputParams[field.key] = isBlank(raw)
        ? Boolean(field.defaultValue)
        : raw === true || raw === "true";
      continue;
    }

    if (field.type === "number" || field.type === "slider") {
      const numeric = numericValue(field, raw);
      if (numeric !== undefined) inputParams[field.key] = numeric;
      continue;
    }

    if (field.type === "select") {
      const value = isBlank(raw) ? (field.defaultValue as string | undefined) : String(raw);
      if (!value) {
        if (field.required) throw new AppError("VALIDATION_ERROR", `${field.label} é obrigatório.`);
        continue;
      }
      if (field.options && !field.options.some((option) => option.value === value)) {
        throw new AppError("VALIDATION_ERROR", `${field.label}: opção inválida.`);
      }
      // `scale` é numérico no provedor, ainda que venha de um select.
      inputParams[field.key] = field.key === "scale" ? Number(value) : value;
      continue;
    }

    // text / textarea
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!value) {
      if (field.required) throw new AppError("VALIDATION_ERROR", `${field.label} é obrigatório.`);
      continue;
    }
    inputParams[field.key] = value;
    promptParts.push(value);
  }

  if (definition.maxTextChars && typeof inputParams.text === "string") {
    if (inputParams.text.length > definition.maxTextChars) {
      throw new AppError(
        "VALIDATION_ERROR",
        `O texto excede ${definition.maxTextChars} caracteres.`,
      );
    }
  }

  if (
    typeof inputParams.duration === "number" &&
    definition.maxDurationSeconds &&
    inputParams.duration > definition.maxDurationSeconds
  ) {
    throw new AppError(
      "VALIDATION_ERROR",
      `A duração excede ${definition.maxDurationSeconds}s.`,
    );
  }

  if (promptParts.length > 0) {
    const moderation = moderatePrompt(promptParts.join("\n"));
    if (!moderation.allowed) {
      throw new AppError(
        "CONTENT_BLOCKED",
        moderation.reason ?? "Conteúdo bloqueado pela moderação.",
      );
    }
  }

  return { inputParams, uploads };
}

/** Executa uma ferramenta: valida, estima e cria a tarefa com reserva de créditos. */
export async function runTool(
  db: Database,
  context: ToolRunContext,
  toolId: string,
  values: ToolValues,
): Promise<{ task: AITask; estimatedCredits: number }> {
  const definition = getToolDefinition(toolId);
  if (!definition) throw new AppError("NOT_FOUND", "Ferramenta não encontrada.");
  if (!definition.available) {
    throw new AppError(
      "CONFLICT",
      definition.unavailableReason ?? "Ferramenta indisponível.",
    );
  }

  const model = await db
    .select()
    .from(aiModels)
    .where(
      and(
        eq(aiModels.provider, definition.provider),
        eq(aiModels.modelId, definition.modelId),
        eq(aiModels.isActive, true),
      ),
    )
    .limit(1);

  if (model.length === 0) {
    throw new AppError("CONFLICT", "O modelo desta ferramenta não está ativo no catálogo.");
  }

  const { inputParams } = await prepareToolInput(db, context, definition, values, {
    requireUploads: true,
  });

  return createAITask(db, {
    organizationId: context.organizationId,
    userId: context.userId,
    type: definition.taskType,
    provider: definition.provider,
    model: definition.modelId,
    inputParams,
    ip: context.ip,
  });
}

/**
 * Estimativa autoritativa de custo (mesma matemática do provedor).
 * Não exige uploads: campos de arquivo viram placeholders que nunca são enviados.
 */
export async function estimateTool(
  db: Database,
  context: ToolRunContext,
  toolId: string,
  values: ToolValues,
  durationSeconds?: number,
): Promise<{ estimatedCredits: number; pricing: ToolDefinition["pricing"] }> {
  const definition = getToolDefinition(toolId);
  if (!definition) throw new AppError("NOT_FOUND", "Ferramenta não encontrada.");
  if (!definition.available) {
    throw new AppError(
      "CONFLICT",
      definition.unavailableReason ?? "Ferramenta indisponível.",
    );
  }

  const { inputParams } = await prepareToolInput(db, context, definition, values, {
    requireUploads: false,
  });

  // Duração informada pelo cliente só é usada para estimativa (validada pelo provedor na execução).
  if (
    durationSeconds !== undefined &&
    Number.isFinite(durationSeconds) &&
    durationSeconds > 0 &&
    inputParams.duration === undefined
  ) {
    inputParams.duration = Math.ceil(durationSeconds);
  }

  const { estimatedCredits } = await estimateTaskCost(
    db,
    definition.provider,
    definition.modelId,
    definition.taskType,
    inputParams,
  );

  return { estimatedCredits, pricing: definition.pricing };
}
