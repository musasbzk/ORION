import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createCampaign, listCampaigns } from "@/modules/commerce/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.campaignRead);

    return withTenant(db, session, async (tx) => {
      const url = new URL(request.url);
      const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
      const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
      const statusParam = url.searchParams.get("status");
      const status = statusParam === "draft" || statusParam === "active" || statusParam === "paused" || statusParam === "completed" || statusParam === "archived" ? statusParam : undefined;

      const result = await listCampaigns(tx, session.organization.id, { limit, offset, status });
      return jsonOk(result);
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.campaignCreate);

    return withTenant(db, session, async (tx) => {
      const body = await request.json();
      const campaign = await createCampaign(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        {
          name: body.name,
          description: body.description ?? null,
          productIds: body.productIds ?? [],
          workflowId: body.workflowId ?? null,
          budgetCents: body.budgetCents ?? null,
          startsAt: body.startsAt ? new Date(body.startsAt) : null,
          endsAt: body.endsAt ? new Date(body.endsAt) : null,
          targets: body.targets ?? {},
        },
      );

      return jsonOk({ campaign }, 201);
    });
  });
}