import { z } from "zod";
import { getDb } from "@/db/client";
import { assertSameOrigin, clientIp, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import {
  createStudioTemplate,
  listStudioTemplates,
} from "@/modules/studio/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(300).nullable().optional(),
  mode: z.enum(["image", "video"]),
  provider: z.string().min(1).max(40),
  modelId: z.string().min(1).max(120),
  blocks: z.record(z.unknown()).default({}),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.templateRead);

    return withTenant(db, session, async (tx) => {
      const url = new URL(request.url);
      const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
      const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
      const modeParam = url.searchParams.get("mode");
      const mode = modeParam === "image" || modeParam === "video" ? modeParam : undefined;

      const result = await listStudioTemplates(tx, session.organization.id, {
        limit,
        offset,
        mode,
      });
      return jsonOk(result);
    });
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.templateCreate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, createSchema);

      const template = await createStudioTemplate(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: clientIp(request),
        },
        { ...input, blocks: input.blocks ?? {} },
      );

      return jsonOk({ template }, 201);
    });
  });
}
