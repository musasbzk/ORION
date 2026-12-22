import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createProduct, listProducts } from "@/modules/commerce/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.productRead);

    return withTenant(db, session, async (tx) => {
      const url = new URL(request.url);
      const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
      const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
      const statusParam = url.searchParams.get("status");
      const status = statusParam === "draft" || statusParam === "active" || statusParam === "archived" ? statusParam : undefined;
      const characterId = url.searchParams.get("characterId") ?? undefined;

      const result = await listProducts(tx, session.organization.id, { limit, offset, status, characterId });
      return jsonOk(result);
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.productCreate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const product = await createProduct(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        {
          name: body.name,
          description: body.description ?? null,
          sku: body.sku ?? null,
          priceCents: body.priceCents ?? null,
          currency: body.currency ?? "BRL",
          characterId: body.characterId ?? null,
          imageAssetIds: body.imageAssetIds ?? [],
          videoAssetIds: body.videoAssetIds ?? [],
          externalUrl: body.externalUrl ?? null,
          metadata: body.metadata ?? {},
        },
      );

      return jsonOk({ product }, 201);
    });
  });
}