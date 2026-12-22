import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createWorkflowTemplate, listWorkflowTemplates } from "@/modules/workflow/service";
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
      const category = url.searchParams.get("category") ?? undefined;
      const isPublicParam = url.searchParams.get("isPublic");
      const isPublic = isPublicParam === "true" ? true : isPublicParam === "false" ? false : undefined;

      const result = await listWorkflowTemplates(tx, session.organization.id, { limit, offset, category, isPublic });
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
      const template = await createWorkflowTemplate(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        {
          name: body.name,
          description: body.description ?? null,
          category: body.category ?? null,
          nodes: body.nodes ?? [],
          edges: body.edges ?? [],
          inputSchema: body.inputSchema ?? {},
          isPublic: body.isPublic ?? false,
        },
      );

      return jsonOk({ template }, 201);
    });
  });
}