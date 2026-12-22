import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { deleteMinedProduct, getMinedProduct, promoteMinedProductToProduct, updateMinedProduct } from "@/modules/commerce/service";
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
    requirePermission(session, PERMISSIONS.minedProductRead);

    return withTenant(db, session, async (tx) => {
      const mined = await getMinedProduct(tx, session.organization.id, id);
      if (!mined) throw new Error("Produto minerado não encontrado");

      return jsonOk({ minedProduct: mined });
    });
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.minedProductUpdate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const mined = await updateMinedProduct(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
        {
          rawName: body.rawName,
          normalizedName: body.normalizedName ?? null,
          source: body.source,
          sourceUrl: body.sourceUrl,
          sourceMetrics: body.sourceMetrics,
          tags: body.tags,
          reviewStatus: body.reviewStatus,
          notes: body.notes ?? null,
          promotedToProductId: body.promotedToProductId ?? null,
        },
      );

      return jsonOk({ minedProduct: mined });
    });
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.minedProductDelete);

    return withTenant(db, session, async (tx) => {
      await deleteMinedProduct(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
      );

      return jsonOk({ deleted: true });
    });
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.minedProductUpdate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const result = await promoteMinedProductToProduct(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
        {
          name: body.name,
          description: body.description,
          sku: body.sku,
          priceCents: body.priceCents,
          currency: body.currency,
          characterId: body.characterId,
          imageAssetIds: body.imageAssetIds,
          videoAssetIds: body.videoAssetIds,
          metadata: body.metadata,
        },
      );

      return jsonOk(result, 201);
    });
  });
}