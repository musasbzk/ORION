import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { assets } from "@/db/schema";
import { handleRoute } from "@/lib/api";
import { AppError } from "@/lib/errors";
import {
  assertSafeStorageKey,
  isStorageConfigured,
  readLocalUpload,
  readStorageObject,
} from "@/lib/storage";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serve uploads locais (quando o S3 não está configurado).
 * Autorização real: a chave precisa pertencer a um ativo da organização da sessão.
 * Isso impede que alguém com uma URL adivinhe arquivos de outro tenant.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  return handleRoute(async () => {
    const { key: segments } = await context.params;
    const key = (segments ?? []).join("/");

    try {
      assertSafeStorageKey(key);
    } catch {
      throw new AppError("NOT_FOUND", "Arquivo não encontrado.");
    }

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.assetRead);

    return withTenant(db, session, async (tx) => {
      const rows = await tx
        .select()
        .from(assets)
        .where(
          and(
            eq(assets.organizationId, session.organization.id),
            eq(assets.storagePath, key),
          ),
        )
        .limit(1);

      const asset = rows[0];
      if (!asset) throw new AppError("NOT_FOUND", "Arquivo não encontrado.");

      const object = isStorageConfigured()
        ? await readStorageObject(key)
        : await readLocalUpload(key).then((body) => (body ? { body, contentType: asset.mimeType } : null));

      if (!object) throw new AppError("NOT_FOUND", "Arquivo não encontrado.");

      return new NextResponse(new Uint8Array(object.body), {
        status: 200,
        headers: {
          "Content-Type": asset.mimeType || object.contentType,
          "Content-Length": String(object.body.length),
          "Content-Disposition": `inline; filename="${key.split("/").pop() ?? "arquivo"}"`,
          "Cache-Control": "private, max-age=300",
          "X-Content-Type-Options": "nosniff",
        },
      });
    });
  });
}
