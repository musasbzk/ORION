import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { getAsset } from "@/modules/ai/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.assetRead);

    return withTenant(db, session, async (tx) => {
      const asset = await getAsset(tx, session.organization.id, id);
      return jsonOk({ asset });
    });
  });
}
