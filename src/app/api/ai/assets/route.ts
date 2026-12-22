import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { listAssets, toggleAssetFavorite, deleteAsset } from "@/modules/ai/service";
import type { Asset } from "@/db/schema";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const toggleSchema = z.object({
  assetId: z.string().uuid(),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.assetRead);

    return withTenant(db, context, async (tx) => {
      const url = new URL(request.url);
      const kindParam = url.searchParams.get("kind");
      const kind = kindParam ?? undefined;
      const taskId = url.searchParams.get("taskId") ?? undefined;
      const limit = parseInt(url.searchParams.get("limit") ?? "20");
      const offset = parseInt(url.searchParams.get("offset") ?? "0");
      const favorite = url.searchParams.get("favorite") === "true";

      const result = await listAssets(tx, context.organization.id, { kind, taskId, limit, offset, favorite });
      return jsonOk(result);
    });
  });
}

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.assetUpdate);

    return withTenant(db, context, async (tx) => {
      const input = await parseJson(request, toggleSchema);
      const asset = await toggleAssetFavorite(tx, context.organization.id, input.assetId, context.user.id);

      return jsonOk({ asset });
    });
  });
}

export async function DELETE(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.assetDelete);

    return withTenant(db, context, async (tx) => {
      const url = new URL(request.url);
      const assetId = url.searchParams.get("assetId");
      if (!assetId) throw new Error("assetId é obrigatório");

      await deleteAsset(tx, context.organization.id, assetId, context.user.id);
      return jsonOk({ ok: true });
    });
  });
}