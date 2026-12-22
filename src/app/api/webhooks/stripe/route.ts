import { getSystemDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { processStripeWebhook } from "@/modules/billing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getSystemDb();

    const signature = request.headers.get("stripe-signature");
    if (!signature) {
      throw new Error("Assinatura Stripe ausente");
    }

    const payload = await request.text();
    await processStripeWebhook(db, payload, signature);

    return jsonOk({ received: true });
  });
}