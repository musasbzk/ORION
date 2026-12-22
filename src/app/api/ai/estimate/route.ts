import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { estimateTaskCost } from "@/modules/ai/service";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  provider: z.string().min(1),
  model: z.string().min(1),
  operation: z.string().min(1),
  inputParams: z.record(z.unknown()),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.creditRead);

    return withTenant(db, context, async (tx) => {
      const input = await parseJson(request, schema);

      const result = await estimateTaskCost(tx, input.provider, input.model, input.operation, input.inputParams);
      return jsonOk(result);
    });
  });
}