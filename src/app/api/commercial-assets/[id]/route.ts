import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { approveCommercialAsset } from "@/modules/commerce/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.commercialAssetUpdate);

    return withTenant(db, session, async (tx) => {
      const asset = await approveCommercialAsset(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
      );

      return jsonOk({ commercialAsset: asset });
    });
  });
}