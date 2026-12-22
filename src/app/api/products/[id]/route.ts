import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { deleteProduct, getProduct, publishProduct, updateProduct } from "@/modules/commerce/service";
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
    requirePermission(session, PERMISSIONS.productRead);

    return withTenant(db, session, async (tx) => {
      const product = await getProduct(tx, session.organization.id, id);
      if (!product) throw new Error("Produto não encontrado");

      return jsonOk({ product });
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
    requirePermission(session, PERMISSIONS.productUpdate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const product = await updateProduct(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
        {
          name: body.name,
          description: body.description ?? null,
          sku: body.sku ?? null,
          priceCents: body.priceCents ?? null,
          currency: body.currency ?? "BRL",
          characterId: body.characterId ?? null,
          imageAssetIds: body.imageAssetIds,
          videoAssetIds: body.videoAssetIds,
          externalUrl: body.externalUrl ?? null,
          metadata: body.metadata,
          status: body.status,
        },
      );

      return jsonOk({ product });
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
    requirePermission(session, PERMISSIONS.productDelete);

    return withTenant(db, session, async (tx) => {
      await deleteProduct(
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
    requirePermission(session, PERMISSIONS.productUpdate);

    return withTenant(db, session, async (tx) => {
      // Publish requires update permission

      const product = await publishProduct(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
      );

      return jsonOk({ product });
    });
  });
}