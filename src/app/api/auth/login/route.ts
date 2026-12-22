import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson, userAgent } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { setSessionCookie } from "@/modules/auth/cookie";
import { authenticateUser, getSessionContext, normalizeEmail } from "@/modules/auth/service";
import { loginSchema } from "@/modules/auth/validation";
import { AUDIT_ACTIONS, recordAudit } from "@/modules/audit/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const ip = clientIp(request);
    const input = await parseJson(request, loginSchema);

    const ipLimit = await consumeRateLimit(`auth:login:ip:${ip ?? "unknown"}`, 20, 5 * 60_000);
    const accountLimit = await consumeRateLimit(
      `auth:login:account:${normalizeEmail(input.email)}`,
      10,
      5 * 60_000,
    );

    if (!ipLimit.ok || !accountLimit.ok) {
      throw new AppError("RATE_LIMITED", "Muitas tentativas de entrada. Aguarde alguns minutos.");
    }

    const db = await getDb();
    const result = await authenticateUser(db, input.email, input.password, {
      ip,
      userAgent: userAgent(request),
    });

    await setSessionCookie(result.token, result.expiresAt);

    const context = await getSessionContext(db, result.token);

    if (context) {
      await recordAudit(db, {
        organizationId: context.organization.id,
        actorUserId: result.user.id,
        action: AUDIT_ACTIONS.userLoggedIn,
        ip,
        metadata: { sessionId: result.sessionId },
      });
    }

    return jsonOk({
      user: result.user,
      organization: context?.organization ?? null,
      roleKey: context?.roleKey ?? null,
      permissions: context?.permissions ?? [],
    });
  });
}
