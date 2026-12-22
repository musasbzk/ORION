import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { deleteWorkflow, getWorkflow, updateWorkflow } from "@/modules/workflow/service";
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
    requirePermission(session, PERMISSIONS.workflowRead);

    return withTenant(db, session, async (tx) => {
      const workflow = await getWorkflow(tx, session.organization.id, id);
      return jsonOk({ workflow });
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
    requirePermission(session, PERMISSIONS.workflowUpdate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const workflow = await updateWorkflow(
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
          nodes: body.nodes,
          edges: body.edges,
          inputSchema: body.inputSchema,
          status: body.status,
        },
      );

      return jsonOk({ workflow });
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
    requirePermission(session, PERMISSIONS.workflowDelete);

    return withTenant(db, session, async (tx) => {
      await deleteWorkflow(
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