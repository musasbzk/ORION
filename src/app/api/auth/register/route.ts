import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson, userAgent } from "@/lib/api";
import { exposeDevTokens, resolveOrigin } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { sendMail } from "@/lib/mailer";
import { verificationEmail } from "@/modules/auth/emails";
import { registerUser } from "@/modules/auth/service";
import { registerSchema } from "@/modules/auth/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const ip = clientIp(request);
    const limit = await consumeRateLimit(`auth:register:${ip ?? "unknown"}`, 5, 10 * 60_000);
    if (!limit.ok) {
      throw new AppError("RATE_LIMITED", "Muitas tentativas de cadastro. Tente novamente em alguns minutos.");
    }

    const input = await parseJson(request, registerSchema);
    const db = await getDb();

    const result = await registerUser(db, input, { ip, userAgent: userAgent(request) });

    const url = `${resolveOrigin(request)}/verify-email?token=${encodeURIComponent(result.verificationToken)}`;
    const mail = await sendMail(
      verificationEmail({
        to: result.user.email,
        name: result.user.name,
        url,
        expiresInHours: 24,
      }),
    );

    return jsonOk(
      {
        user: result.user,
        organization: result.organization,
        email: {
          delivered: mail.delivered,
          driver: mail.driver,
          ...(exposeDevTokens() && mail.error ? { error: mail.error } : {}),
        },
        ...(exposeDevTokens() ? { devVerificationUrl: url } : {}),
      },
      201,
    );
  });
}
