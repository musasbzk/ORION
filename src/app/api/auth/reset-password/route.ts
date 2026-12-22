import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { resetPassword } from "@/modules/auth/service";
import { resetPasswordSchema } from "@/modules/auth/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const ip = clientIp(request);
    const limit = await consumeRateLimit(`auth:reset:${ip ?? "unknown"}`, 10, 15 * 60_000);
    if (!limit.ok) {
      throw new AppError("RATE_LIMITED", "Muitas tentativas. Aguarde alguns minutos.");
    }

    const input = await parseJson(request, resetPasswordSchema);
    const db = await getDb();
    await resetPassword(db, input.token, input.password, ip);

    return jsonOk({
      ok: true,
      message: "Senha atualizada. Entre com a nova senha.",
    });
  });
}
