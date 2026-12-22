import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { revokeInvitation } from "@/modules/org/invitations";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { id } = await context.params;
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.memberInvite);

    return withTenant(db, session, async (tx) => {
      await revokeInvitation(tx, session.organization.id, id, session.user.id, null);

      return jsonOk({ ok: true });
    });
  });
}