import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createInvitation, listInvitations, revokeInvitation } from "@/modules/org/invitations";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  email: z.string().email(),
  roleKey: z.enum(["admin", "member", "viewer"]),
});

export async function GET() {
  return handleRoute(async () => {
    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.memberRead);

    return withTenant(db, context, async (tx) => {
      const invitations = await listInvitations(tx, context.organization.id);
      return jsonOk({ invitations });
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.memberInvite);

    return withTenant(db, context, async (tx) => {
      const input = await parseJson(request, createSchema);

      const result = await createInvitation(
        tx,
        { organizationId: context.organization.id, actorUserId: context.user.id, ip: null },
        input,
      );

      return jsonOk(result, 201);
    });
  });
}