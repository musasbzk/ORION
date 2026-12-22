import { getSystemDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { providerRegistry } from "@/modules/ai/providers";
import { completeAITask } from "@/modules/ai/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getSystemDb();

    const signature = request.headers.get("x-fal-signature");
    const payload = await request.json();

    const falProvider = providerRegistry.get("fal");
    if (!falProvider || !falProvider.parseWebhook) {
      throw new Error("Provedor FAL não configurado ou não suporta webhook");
    }

    const result = falProvider.parseWebhook(payload, signature ?? undefined);

    if (result.handle.externalId) {
      await completeAITask(db, result.handle.externalId, result);
    }

    return jsonOk({ received: true });
  });
}