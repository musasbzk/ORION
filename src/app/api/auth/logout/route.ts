import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk } from "@/lib/api";
import { AUDIT_ACTIONS, recordAudit } from "@/modules/audit/service";
import { clearSessionCookie, readSessionToken } from "@/modules/auth/cookie";
import { getSessionContext, revokeSessionByToken } from "@/modules/auth/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const token = await readSessionToken();
    const context = await getSessionContext(db, token);

    if (token) {
      await revokeSessionByToken(db, token);
    }
    await clearSessionCookie();

    if (context) {
      await recordAudit(db, {
        organizationId: context.organization.id,
        actorUserId: context.user.id,
        action: AUDIT_ACTIONS.userLoggedOut,
        ip: clientIp(request),
      });
    }

    return jsonOk({ ok: true });
  });
}
