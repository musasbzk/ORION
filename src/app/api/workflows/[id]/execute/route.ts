import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { executeWorkflow } from "@/modules/workflow/service";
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
    requirePermission(session, PERMISSIONS.workflowExecute);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const result = await executeWorkflow(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        {
          workflowId: id,
          inputs: body.inputs ?? {},
        },
      );

      return jsonOk(result, 201);
    });
  });
}