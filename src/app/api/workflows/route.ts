import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createWorkflow, listWorkflows } from "@/modules/workflow/service";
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
      const statusParam = url.searchParams.get("status");
      const status = statusParam === "draft" || statusParam === "active" || statusParam === "archived" ? statusParam : undefined;

      const result = await listWorkflows(tx, session.organization.id, { limit, offset, status });
      return jsonOk(result);
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.workflowCreate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const workflow = await createWorkflow(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        {
          name: body.name,
          description: body.description ?? null,
          nodes: body.nodes ?? [],
          edges: body.edges ?? [],
          inputSchema: body.inputSchema ?? {},
        },
      );

      return jsonOk({ workflow }, 201);
    });
  });
}