import { getSystemDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { processMercadoPagoWebhook } from "@/modules/billing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const db = await getSystemDb();

    const payload = await request.text();
    const data = JSON.parse(payload);

    // Mercado Pago envia notificações com topic e id
    // Ex: { "topic": "preapproval", "id": "123456" }
    await processMercadoPagoWebhook(db, {
      id: data.id ?? `mp_${Date.now()}`,
      type: data.topic ?? "unknown",
      payload: data,
    });

    return jsonOk({ received: true });
  });
}