import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { getBillingSummary, listInvoices, listPaymentTransactions } from "@/modules/billing/service";
import { listActivePlans, getPlan } from "@/modules/billing/plans";
import { getSubscription } from "@/modules/billing/subscriptions";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return handleRoute(async () => {
    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.billingRead);

    return withTenant(db, context, async (tx) => {
      const summary = await getBillingSummary({ db: tx, organizationId: context.organization.id, actorUserId: context.user.id, ip: null });
      const plans = await listActivePlans(tx);

      return jsonOk({
        credits: summary.credits,
        subscription: summary.subscription,
        currentPlan: summary.currentPlan,
        plans,
      });
    });
  });
}