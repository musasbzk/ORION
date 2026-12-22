import { z } from "zod";
import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { generateFromStudio } from "@/modules/studio/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  mode: z.enum(["image", "video"]),
  provider: z.string().min(1).max(40),
  modelId: z.string().min(1).max(120),
  blocks: z.record(z.unknown()).default({}),
  templateId: z.string().uuid().nullable().optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.taskCreate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, schema);
      const result = await generateFromStudio(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: clientIp(request),
        },
        { ...input, blocks: input.blocks ?? {} },
      );

      return jsonOk(result, 201);
    });
  });
}
