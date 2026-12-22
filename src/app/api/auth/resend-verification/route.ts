import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { exposeDevTokens, resolveOrigin } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { sendMail } from "@/lib/mailer";
import { consumeRateLimit } from "@/lib/rate-limit";
import { verificationEmail } from "@/modules/auth/emails";
import {
  createEmailVerification,
  findUserForVerificationResend,
  normalizeEmail,
} from "@/modules/auth/service";
import { resendVerificationSchema } from "@/modules/auth/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const ip = clientIp(request);
    const input = await parseJson(request, resendVerificationSchema);
    const email = normalizeEmail(input.email);

    const limit = await consumeRateLimit(`auth:resend:${ip ?? "unknown"}:${email}`, 3, 15 * 60_000);
    if (!limit.ok) {
      throw new AppError("RATE_LIMITED", "Muitos pedidos de reenvio. Aguarde alguns minutos.");
    }

    const db = await getDb();
    const target = await findUserForVerificationResend(db, email);

    if (!target.userId || target.alreadyVerified) {
      return jsonOk({
        ok: true,
        message: "Se este e-mail estiver pendente de confirmação, enviaremos um novo link.",
      });
    }

    const token = await createEmailVerification(db, target.userId, target.organizationId, ip);
    const url = `${resolveOrigin(request)}/verify-email?token=${encodeURIComponent(token)}`;
    const mail = await sendMail(
      verificationEmail({
        to: email,
        name: target.name ?? email,
        url,
        expiresInHours: 24,
      }),
    );

    return jsonOk({
      ok: true,
      message: "Se este e-mail estiver pendente de confirmação, enviaremos um novo link.",
      email: { delivered: mail.delivered, driver: mail.driver },
      ...(exposeDevTokens() ? { devVerificationUrl: url } : {}),
    });
  });
}
