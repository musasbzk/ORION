import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createCheckoutSession } from "@/modules/billing/service";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  planKey: z.string().min(1),
  provider: z.enum(["stripe", "mercadopago"]),
  successUrl: z.string().url(),
  cancelUrl: z.string().url(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.billingManage);

    return withTenant(db, context, async (tx) => {
      const input = await parseJson(request, schema);

      const result = await createCheckoutSession(
        { db: tx, organizationId: context.organization.id, actorUserId: context.user.id, ip: null },
        input,
      );

      return jsonOk(result);
    });
  });
}