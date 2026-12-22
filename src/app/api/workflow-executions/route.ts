import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { getWorkflowExecution, listWorkflowExecutions } from "@/modules/workflow/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.workflowRead);

    return withTenant(db, session, async (tx) => {
      const url = new URL(request.url);
      const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
      const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
      const workflowId = url.searchParams.get("workflowId") ?? undefined;
      const statusParam = url.searchParams.get("status");
      const status = statusParam === "pending" || statusParam === "running" || statusParam === "succeeded" || statusParam === "failed" || statusParam === "canceled" || statusParam === "paused" ? statusParam : undefined;

      const result = await listWorkflowExecutions(tx, session.organization.id, { limit, offset, workflowId, status });
      return jsonOk(result);
    });
  });
}