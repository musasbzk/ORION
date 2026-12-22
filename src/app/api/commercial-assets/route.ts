import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createCommercialAsset, listCommercialAssets } from "@/modules/commerce/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.commercialAssetRead);

    return withTenant(db, session, async (tx) => {
      const url = new URL(request.url);
      const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
      const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
      const productId = url.searchParams.get("productId") ?? undefined;
      const campaignId = url.searchParams.get("campaignId") ?? undefined;
      const approvedParam = url.searchParams.get("approved");
      const approved = approvedParam === "true" ? true : approvedParam === "false" ? false : undefined;

      const result = await listCommercialAssets(tx, session.organization.id, { limit, offset, productId, campaignId, approved });
      return jsonOk(result);
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.commercialAssetCreate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const asset = await createCommercialAsset(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        {
          assetId: body.assetId,
          productId: body.productId ?? null,
          campaignId: body.campaignId ?? null,
          adTemplateId: body.adTemplateId ?? null,
          usageType: body.usageType,
          platform: body.platform,
          approved: body.approved ?? false,
        },
      );

      return jsonOk({ commercialAsset: asset }, 201);
    });
  });
}