import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { getWorkflowTemplate } from "@/modules/workflow/service";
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
      const template = await getWorkflowTemplate(tx, session.organization.id, id);
      if (!template) {
        throw new Error("Template não encontrado");
      }

      return jsonOk({ template });
    });
  });
}