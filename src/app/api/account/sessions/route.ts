import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk } from "@/lib/api";
import { AUDIT_ACTIONS, recordAudit } from "@/modules/audit/service";
import { requireAuth } from "@/modules/auth/guard";
import { listSessions, revokeAllSessions } from "@/modules/auth/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return handleRoute(async () => {
    const db = await getDb();
    const context = await requireAuth(db);
    const sessions = await listSessions(db, context.user.id, context.sessionId);

    return jsonOk({ sessions });
  });
}

/** Encerra todas as outras sessões do usuário (mantém a atual). */
export async function DELETE(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);
    const revoked = await revokeAllSessions(db, context.user.id, context.sessionId);

    await recordAudit(db, {
      organizationId: context.organization.id,
      actorUserId: context.user.id,
      action: AUDIT_ACTIONS.sessionRevoked,
      metadata: { scope: "others", revoked },
    });

    return jsonOk({ ok: true, revoked });
  });
}
