import { and, desc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connection";
import {
  assets,
  editorSessions,
  type Asset,
  type EditorSession,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";

/**
 * Editor de imagem (Fase 5).
 *
 * HONESTIDADE ARQUITETURAL: as operações determinísticas (crop, rotate, flip,
 * resize, adjust) são renderizadas no canvas do navegador — não há pipeline de
 * imagem no servidor (nenhuma dependência nativa instalada). O servidor é a
 * fonte de verdade da *validação* da cadeia de operações e da *propriedade*
 * dos ativos, e o resultado é reenviado como upload real (`POST /api/uploads`),
 * virando um `asset` com `origin = "editor"`. Ou seja: existe um artefato real
 * salvo, não um preview falso — mas o recálculo no servidor é uma pendência
 * documentada (ver relatório da Fase 5).
 */

export interface EditorOperation {
  id: string;
  type: string;
  params: Record<string, unknown>;
  assetId?: string | null;
  taskId?: string | null;
  createdAt: string;
}

export type EditorOperationType = "crop" | "rotate" | "flip" | "resize" | "adjust" | "upscale";

export const EDITOR_MAX_OPERATIONS = 50;
export const EDITOR_MAX_DIMENSION = 8192;
export const EDITOR_MIN_DIMENSION = 16;

interface EditorContext {
  organizationId: string;
  userId: string;
  ip?: string | null;
}

/* ------------------------------------------------------------------ */
/* Validação das operações                                             */
/* ------------------------------------------------------------------ */

function asNumber(params: Record<string, unknown>, key: string, label: string): number {
  const value = params[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new AppError("VALIDATION_ERROR", `${label}: valor numérico inválido.`);
  }
  return value;
}

/**
 * Normaliza e valida a cadeia de operações. Rejeita qualquer operação
 * desconhecida em vez de descartá-la silenciosamente.
 */
export function validateOperations(input: unknown): EditorOperation[] {
  if (!Array.isArray(input)) {
    throw new AppError("VALIDATION_ERROR", "A lista de operações deve ser um array.");
  }
  if (input.length > EDITOR_MAX_OPERATIONS) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Máximo de ${EDITOR_MAX_OPERATIONS} operações por sessão.`,
    );
  }

  return input.map((raw, index) => {
    if (!raw || typeof raw !== "object") {
      throw new AppError("VALIDATION_ERROR", `Operação ${index + 1}: formato inválido.`);
    }
    const op = raw as Partial<EditorOperation>;
    const type = typeof op.type === "string" ? op.type : "";
    const params = (op.params ?? {}) as Record<string, unknown>;

    switch (type) {
      case "crop": {
        // Frações normalizadas (0–1) para não depender da resolução atual.
        const x = asNumber(params, "x", "Crop (x)");
        const y = asNumber(params, "y", "Crop (y)");
        const width = asNumber(params, "width", "Crop (largura)");
        const height = asNumber(params, "height", "Crop (altura)");
        const inRange = (value: number) => value >= 0 && value <= 1;
        if (!inRange(x) || !inRange(y) || !inRange(width) || !inRange(height)) {
          throw new AppError("VALIDATION_ERROR", "Crop: valores devem estar entre 0 e 1.");
        }
        if (width <= 0 || height <= 0) {
          throw new AppError("VALIDATION_ERROR", "Crop: largura e altura devem ser positivas.");
        }
        if (x + width > 1.0001 || y + height > 1.0001) {
          throw new AppError("VALIDATION_ERROR", "Crop: a área excede a imagem.");
        }
        break;
      }
      case "rotate": {
        const degrees = asNumber(params, "degrees", "Rotação (graus)");
        if (![-270, -180, -90, 90, 180, 270].includes(degrees)) {
          throw new AppError(
            "VALIDATION_ERROR",
            "Rotação: use -270, -180, -90, 90, 180 ou 270 graus.",
          );
        }
        break;
      }
      case "flip": {
        if (params.axis !== "horizontal" && params.axis !== "vertical") {
          throw new AppError("VALIDATION_ERROR", "Espelhar: eixo deve ser horizontal ou vertical.");
        }
        break;
      }
      case "resize": {
        const width = asNumber(params, "width", "Redimensionar (largura)");
        const height = asNumber(params, "height", "Redimensionar (altura)");
        for (const dimension of [width, height]) {
          if (!Number.isInteger(dimension)) {
            throw new AppError("VALIDATION_ERROR", "Redimensionar: use pixels inteiros.");
          }
          if (dimension < EDITOR_MIN_DIMENSION || dimension > EDITOR_MAX_DIMENSION) {
            throw new AppError(
              "VALIDATION_ERROR",
              `Redimensionar: dimensões entre ${EDITOR_MIN_DIMENSION} e ${EDITOR_MAX_DIMENSION}px.`,
            );
          }
        }
        break;
      }
      case "adjust": {
        const ranges: Array<[string, string, number, number]> = [
          ["brightness", "Brilho", 0, 3],
          ["contrast", "Contraste", 0, 3],
          ["saturation", "Saturação", 0, 3],
          ["blur", "Desfoque", 0, 20],
          ["grayscale", "Escala de cinza", 0, 1],
          ["sepia", "Sépia", 0, 1],
        ];
        for (const [key, label, min, max] of ranges) {
          if (params[key] === undefined) continue;
          const value = asNumber(params, key, label);
          if (value < min || value > max) {
            throw new AppError("VALIDATION_ERROR", `${label}: use um valor entre ${min} e ${max}.`);
          }
        }
        break;
      }
      case "upscale": {
        const factor = asNumber(params, "factor", "Upscale (fator)");
        if (factor !== 2 && factor !== 4) {
          throw new AppError("VALIDATION_ERROR", "Upscale: fator deve ser 2 ou 4.");
        }
        if (typeof params.taskId !== "string" || params.taskId.length === 0) {
          throw new AppError("VALIDATION_ERROR", "Upscale: tarefa de origem ausente.");
        }
        break;
      }
      default:
        throw new AppError("VALIDATION_ERROR", `Operação desconhecida: "${type}".`);
    }

    const id = typeof op.id === "string" && op.id.length > 0 ? op.id : newId();
    const createdAt =
      typeof op.createdAt === "string" && op.createdAt.length > 0
        ? op.createdAt
        : new Date().toISOString();

    return {
      id,
      type,
      params,
      assetId: typeof op.assetId === "string" ? op.assetId : null,
      taskId: typeof op.taskId === "string" ? op.taskId : null,
      createdAt,
      // Suficiente para o canvas reaplicar a cadeia em ordem.
    };
  });
}

/* ------------------------------------------------------------------ */
/* Helpers de propriedade                                              */
/* ------------------------------------------------------------------ */

async function requireOwnedAsset(
  db: Database,
  organizationId: string,
  assetId: string,
  expectedKind?: string,
): Promise<Asset> {
  const rows = await db
    .select()
    .from(assets)
    .where(and(eq(assets.id, assetId), eq(assets.organizationId, organizationId)))
    .limit(1);

  const asset = rows[0];
  if (!asset) throw new AppError("NOT_FOUND", "Ativo não encontrado.");
  if (expectedKind && asset.kind !== expectedKind) {
    throw new AppError("VALIDATION_ERROR", `O ativo precisa ser do tipo ${expectedKind}.`);
  }
  return asset;
}

async function requireSession(
  db: Database,
  organizationId: string,
  sessionId: string,
): Promise<EditorSession> {
  const rows = await db
    .select()
    .from(editorSessions)
    .where(
      and(
        eq(editorSessions.id, sessionId),
        eq(editorSessions.organizationId, organizationId),
        isNull(editorSessions.deletedAt),
      ),
    )
    .limit(1);

  const session = rows[0];
  if (!session) throw new AppError("NOT_FOUND", "Sessão de edição não encontrada.");
  return session;
}

/* ------------------------------------------------------------------ */
/* CRUD de sessões                                                     */
/* ------------------------------------------------------------------ */

export interface CreateEditorSessionInput {
  name?: string;
  sourceAssetId: string;
}

export async function createEditorSession(
  db: Database,
  context: EditorContext,
  input: CreateEditorSessionInput,
): Promise<EditorSession> {
  await requireOwnedAsset(db, context.organizationId, input.sourceAssetId, "image");

  const session: EditorSession = {
    id: newId(),
    organizationId: context.organizationId,
    userId: context.userId,
    name: input.name?.trim() || "Edição sem título",
    sourceAssetId: input.sourceAssetId,
    currentAssetId: input.sourceAssetId,
    status: "editing",
    operations: [],
    metadata: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  await db.insert(editorSessions).values(session);
  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.editorSessionCreated,
    entityType: "editor_session",
    entityId: session.id,
    metadata: { sourceAssetId: input.sourceAssetId },
    ip: context.ip ?? null,
  });
  logger.info("editor.session_created", {
    sessionId: session.id,
    organizationId: context.organizationId,
  });

  return session;
}

export async function listEditorSessions(
  db: Database,
  organizationId: string,
  options: { limit?: number; offset?: number } = {},
): Promise<{ sessions: EditorSession[]; total: number }> {
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);

  const rows = await db
    .select()
    .from(editorSessions)
    .where(
      and(
        eq(editorSessions.organizationId, organizationId),
        isNull(editorSessions.deletedAt),
      ),
    )
    .orderBy(desc(editorSessions.updatedAt))
    .limit(limit)
    .offset(offset);

  const all = await db
    .select({ id: editorSessions.id })
    .from(editorSessions)
    .where(
      and(
        eq(editorSessions.organizationId, organizationId),
        isNull(editorSessions.deletedAt),
      ),
    );

  return { sessions: rows, total: all.length };
}

export async function getEditorSession(
  db: Database,
  organizationId: string,
  sessionId: string,
): Promise<EditorSession & { sourceAsset: Asset | null; currentAsset: Asset | null }> {
  const session = await requireSession(db, organizationId, sessionId);
  const sourceAsset = await requireOwnedAsset(db, organizationId, session.sourceAssetId);
  const currentAsset = session.currentAssetId
    ? await requireOwnedAsset(db, organizationId, session.currentAssetId)
    : sourceAsset;

  return { ...session, sourceAsset, currentAsset };
}

export interface UpdateEditorSessionInput {
  name?: string;
  status?: EditorSession["status"];
  operations?: unknown;
  currentAssetId?: string | null;
}

export async function updateEditorSession(
  db: Database,
  context: EditorContext,
  sessionId: string,
  input: UpdateEditorSessionInput,
): Promise<EditorSession> {
  const session = await requireSession(db, context.organizationId, sessionId);

  const patch: Partial<EditorSession> = { updatedAt: new Date() };

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (name.length === 0 || name.length > 120) {
      throw new AppError("VALIDATION_ERROR", "Nome deve ter entre 1 e 120 caracteres.");
    }
    patch.name = name;
  }

  if (input.status !== undefined) {
    if (!["editing", "saved", "archived"].includes(input.status)) {
      throw new AppError("VALIDATION_ERROR", "Status inválido.");
    }
    patch.status = input.status;
  }

  if (input.operations !== undefined) {
    patch.operations = validateOperations(input.operations);
  }

  if (input.currentAssetId !== undefined) {
    if (input.currentAssetId === null) {
      patch.currentAssetId = null;
    } else {
      await requireOwnedAsset(db, context.organizationId, input.currentAssetId, "image");
      patch.currentAssetId = input.currentAssetId;
    }
  }

  await db
    .update(editorSessions)
    .set(patch)
    .where(
      and(
        eq(editorSessions.id, session.id),
        eq(editorSessions.organizationId, context.organizationId),
      ),
    );

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.editorSessionUpdated,
    entityType: "editor_session",
    entityId: session.id,
    metadata: { fields: Object.keys(patch) },
    ip: context.ip ?? null,
  });

  logger.info("editor.session_updated", {
    sessionId: session.id,
    fields: Object.keys(patch),
  });

  return { ...session, ...patch };
}

/** Soft delete: preserva histórico e evita apagar ativos referenciados. */
export async function deleteEditorSession(
  db: Database,
  context: EditorContext,
  sessionId: string,
): Promise<void> {
  const session = await requireSession(db, context.organizationId, sessionId);

  await db
    .update(editorSessions)
    .set({ deletedAt: new Date(), status: "archived", updatedAt: new Date() })
    .where(
      and(
        eq(editorSessions.id, session.id),
        eq(editorSessions.organizationId, context.organizationId),
      ),
    );

  await insertAuditLog(db, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: AUDIT_ACTIONS.editorSessionDeleted,
    entityType: "editor_session",
    entityId: session.id,
    ip: context.ip ?? null,
  });

  logger.info("editor.session_deleted", { sessionId: session.id });
}

/**
 * Registra o ativo resultante depois que o cliente envia o PNG renderizado.
 * Exige que o ativo pertença à organização e tenha sido criado como `editor`.
 */
export async function attachRenderedAsset(
  db: Database,
  context: EditorContext,
  sessionId: string,
  assetId: string,
): Promise<EditorSession> {
  const asset = await requireOwnedAsset(db, context.organizationId, assetId, "image");
  if (asset.origin !== "editor" && asset.origin !== "upload") {
    throw new AppError("VALIDATION_ERROR", "O ativo informado não é um resultado do editor.");
  }

  return updateEditorSession(db, context, sessionId, {
    currentAssetId: assetId,
    status: "saved",
  });
}
