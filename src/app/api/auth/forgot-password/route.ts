import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { exposeDevTokens, resolveOrigin } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { sendMail } from "@/lib/mailer";
import { consumeRateLimit } from "@/lib/rate-limit";
import { passwordResetEmail } from "@/modules/auth/emails";
import { normalizeEmail, requestPasswordReset } from "@/modules/auth/service";
import { forgotPasswordSchema } from "@/modules/auth/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GENERIC_MESSAGE = "Se este e-mail estiver cadastrado, enviaremos um link de redefinição.";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const ip = clientIp(request);
    const input = await parseJson(request, forgotPasswordSchema);
    const email = normalizeEmail(input.email);

    const ipLimit = await consumeRateLimit(`auth:forgot:ip:${ip ?? "unknown"}`, 10, 60 * 60_000);
    const accountLimit = await consumeRateLimit(`auth:forgot:account:${email}`, 3, 60 * 60_000);
    if (!ipLimit.ok || !accountLimit.ok) {
      throw new AppError("RATE_LIMITED", "Muitos pedidos. Aguarde antes de tentar novamente.");
    }

    const db = await getDb();
    const result = await requestPasswordReset(db, email, ip);

    if (!result) {
      return jsonOk({ ok: true, message: GENERIC_MESSAGE });
    }

    const url = `${resolveOrigin(request)}/reset-password?token=${encodeURIComponent(result.token)}`;
    const mail = await sendMail(
      passwordResetEmail({ to: result.user.email, name: result.user.name, url, expiresInMinutes: 60 }),
    );

    return jsonOk({
      ok: true,
      message: GENERIC_MESSAGE,
      email: { delivered: mail.delivered, driver: mail.driver },
      ...(exposeDevTokens() ? { devResetUrl: url } : {}),
    });
  });
}
