import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { requireAuth } from "@/modules/auth/guard";
import { changePassword } from "@/modules/auth/service";
import { changePasswordSchema } from "@/modules/auth/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);

    const limit = await consumeRateLimit(`auth:change:${context.user.id}`, 5, 15 * 60_000);
    if (!limit.ok) {
      throw new AppError("RATE_LIMITED", "Muitas alterações de senha. Aguarde alguns minutos.");
    }

    const input = await parseJson(request, changePasswordSchema);
    await changePassword(
      db,
      context.user.id,
      input.currentPassword,
      input.newPassword,
      context.sessionId,
    );

    return jsonOk({
      ok: true,
      message: "Senha alterada. As outras sessões foram encerradas.",
    });
  });
}
