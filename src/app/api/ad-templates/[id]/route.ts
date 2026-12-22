import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { deleteAdTemplate, getAdTemplate, updateAdTemplate } from "@/modules/commerce/service";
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
    requirePermission(session, PERMISSIONS.adTemplateRead);

    return withTenant(db, session, async (tx) => {
      const template = await getAdTemplate(tx, session.organization.id, id);
      if (!template) throw new Error("Template não encontrado");

      return jsonOk({ template });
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
    requirePermission(session, PERMISSIONS.adTemplateUpdate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const template = await updateAdTemplate(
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
          category: body.category,
          structure: body.structure,
          exampleData: body.exampleData,
          isPublic: body.isPublic,
        },
      );

      return jsonOk({ template });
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
    requirePermission(session, PERMISSIONS.adTemplateDelete);

    return withTenant(db, session, async (tx) => {
      await deleteAdTemplate(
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