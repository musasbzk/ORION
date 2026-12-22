import { z } from "zod";
import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { estimateTool } from "@/modules/tools/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  values: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).default({}),
  durationSeconds: z.number().positive().max(600).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ toolId: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { toolId } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.creditRead);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, schema);

      const result = await estimateTool(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        toolId,
        input.values ?? {},
        input.durationSeconds,
      );

      return jsonOk(result);
    });
  });
}
