import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createMinedProduct, listMinedProducts } from "@/modules/commerce/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.minedProductRead);

    return withTenant(db, session, async (tx) => {
      const url = new URL(request.url);
      const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
      const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
      const sourceParam = url.searchParams.get("source");
      const source = sourceParam === "tiktok" || sourceParam === "instagram" || sourceParam === "youtube" || sourceParam === "amazon" || sourceParam === "aliexpress" || sourceParam === "manual" ? sourceParam : undefined;
      const reviewStatusParam = url.searchParams.get("reviewStatus");
      const reviewStatus = reviewStatusParam === "pending" || reviewStatusParam === "approved" || reviewStatusParam === "rejected" ? reviewStatusParam : undefined;

      const result = await listMinedProducts(tx, session.organization.id, { limit, offset, source, reviewStatus });
      return jsonOk(result);
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.minedProductCreate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const mined = await createMinedProduct(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        {
          rawName: body.rawName,
          normalizedName: body.normalizedName ?? null,
          source: body.source,
          sourceUrl: body.sourceUrl,
          sourceMetrics: body.sourceMetrics ?? {},
          tags: body.tags ?? [],
          reviewStatus: body.reviewStatus ?? "pending",
          notes: body.notes ?? null,
        },
      );

      return jsonOk({ minedProduct: mined }, 201);
    });
  });
}