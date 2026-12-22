import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { getWorkflowExecution, getWorkflowNodeLogs } from "@/modules/workflow/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.workflowRead);

    return withTenant(db, session, async (tx) => {
      const execution = await getWorkflowExecution(tx, session.organization.id, id);
      if (!execution) {
        throw new Error("Execução não encontrada");
      }

      const url = new URL(request.url);
      const includeLogs = url.searchParams.get("logs") === "true";
      let logs: Awaited<ReturnType<typeof getWorkflowNodeLogs>> = [];

      if (includeLogs) {
        logs = await getWorkflowNodeLogs(tx, session.organization.id, id, { limit: 200 });
      }

      return jsonOk({ execution, logs });
    });
  });
}