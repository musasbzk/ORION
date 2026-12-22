import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";
import { verifyEmailSchema } from "@/modules/auth/validation";
import { verifyEmail } from "@/modules/auth/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const ip = clientIp(request);
    const limit = await consumeRateLimit(`auth:verify:${ip ?? "unknown"}`, 20, 10 * 60_000);
    if (!limit.ok) {
      throw new AppError("RATE_LIMITED", "Muitas tentativas. Aguarde alguns minutos.");
    }

    const input = await parseJson(request, verifyEmailSchema);
    const db = await getDb();
    const user = await verifyEmail(db, input.token);

    return jsonOk({ verified: true, email: user.email });
  });
}
