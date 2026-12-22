import { getDb } from "@/db/client";
import { assets } from "@/db/schema";
import { assertSameOrigin, clientIp, handleRoute, jsonOk } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  UPLOAD_LIMITS,
  detectFileType,
  saveUpload,
  type AssetKind,
} from "@/lib/storage";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { insertAuditLog, AUDIT_ACTIONS } from "@/modules/audit/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Teto absoluto do corpo da requisição (maior limite por tipo + folga). */
const MAX_REQUEST_BYTES = Math.max(...Object.values(UPLOAD_LIMITS)) + 2 * 1024 * 1024;

const KINDS: AssetKind[] = ["image", "video", "audio"];

function parseIntegerField(value: FormDataEntryValue | null, label: string): number | null {
  if (value === null) return null;
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new AppError("VALIDATION_ERROR", `${label} inválido.`);
  }
  return parsed;
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.assetCreate);

    return withTenant(db, session, async (tx) => {
      const ip = clientIp(request);
      const rate = await consumeRateLimit(`uploads:${session.user.id}`, 40, 10 * 60_000);
      if (!rate.ok) {
        throw new AppError("RATE_LIMITED", "Muitos uploads em sequência. Aguarde alguns minutos.");
      }

      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
        throw new AppError("VALIDATION_ERROR", "Arquivo maior que o limite permitido.");
      }

      let form: FormData;
      try {
        form = await request.formData();
      } catch {
        throw new AppError("VALIDATION_ERROR", "Envie o arquivo como multipart/form-data.");
      }

      const file = form.get("file");
      if (!(file instanceof File)) {
        throw new AppError("VALIDATION_ERROR", "Campo 'file' é obrigatório.");
      }

      const kind = String(form.get("kind") ?? "");
      if (!KINDS.includes(kind as AssetKind)) {
        throw new AppError("VALIDATION_ERROR", "Informe kind como image, video ou audio.");
      }
      const assetKind = kind as AssetKind;

      const originRaw = String(form.get("origin") ?? "upload");
      if (originRaw !== "upload" && originRaw !== "editor") {
        throw new AppError("VALIDATION_ERROR", "Origin deve ser 'upload' ou 'editor'.");
      }

      const limit = UPLOAD_LIMITS[assetKind];
      if (file.size === 0) {
        throw new AppError("VALIDATION_ERROR", "Arquivo vazio.");
      }
      if (file.size > limit) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Arquivo excede o limite de ${Math.round(limit / (1024 * 1024))} MB.`,
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());

      // O tipo real vem dos magic bytes — Content-Type e extensão são ignorados.
      const detected = detectFileType(buffer, assetKind);
      if (!detected) {
        throw new AppError(
          "VALIDATION_ERROR",
          `O arquivo não é um ${assetKind === "image" ? "imagem" : assetKind === "video" ? "vídeo" : "áudio"} válido.`,
        );
      }

      const width = parseIntegerField(form.get("width"), "Largura");
      const height = parseIntegerField(form.get("height"), "Altura");
      const durationSeconds = parseIntegerField(form.get("durationSeconds"), "Duração");

      const saved = await saveUpload({
        organizationId: session.organization.id,
        kind: assetKind,
        buffer,
        mimeType: detected.mimeType,
        ext: detected.ext,
      });

      const asset = {
        id: newId(),
        organizationId: session.organization.id,
        userId: session.user.id,
        taskId: null,
        kind: assetKind,
        origin: originRaw,
        mimeType: detected.mimeType,
        url: saved.url,
        thumbnailUrl: null,
        width,
        height,
        durationSeconds,
        fileSizeBytes: saved.sizeBytes,
        storagePath: saved.key,
        prompt: null,
        negativePrompt: null,
        model: null,
        parameters: { originalName: file.name.slice(0, 200) },
        creditsCost: 0,
        isFavorite: false,
        tags: [],
      };

      await tx.insert(assets).values(asset);

      await insertAuditLog(tx, {
        organizationId: session.organization.id,
        actorUserId: session.user.id,
        action: AUDIT_ACTIONS.uploadCreated,
        entityType: "asset",
        entityId: asset.id,
        metadata: { kind: assetKind, size: saved.sizeBytes, origin: originRaw },
        ip,
      });

      logger.info("upload.saved", {
        assetId: asset.id,
        organizationId: session.organization.id,
        kind: assetKind,
        size: saved.sizeBytes,
        ip,
      });

      return jsonOk({ asset }, 201);
    });
  });
}
