import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { updateMemberRole, removeMember } from "@/modules/org/invitations";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const roleSchema = z.object({
  roleKey: z.enum(["owner", "admin", "member", "viewer"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { userId } = await context.params;
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.memberRole);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, roleSchema);

      const membership = await updateMemberRole(
        tx,
        { organizationId: session.organization.id, actorUserId: session.user.id, ip: null },
        userId,
        input.roleKey,
      );

      return jsonOk({ membership });
    });
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { userId } = await context.params;
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.memberRemove);

    return withTenant(db, session, async (tx) => {
      await removeMember(
        tx,
        { organizationId: session.organization.id, actorUserId: session.user.id, ip: null },
        userId,
      );

      return jsonOk({ ok: true });
    });
  });
}