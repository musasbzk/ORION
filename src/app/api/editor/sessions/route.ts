import { z } from "zod";
import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createEditorSession, listEditorSessions } from "@/modules/tools/editor";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().max(120).optional(),
  sourceAssetId: z.string().uuid(),
});

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.assetRead);

    return withTenant(db, session, async (tx) => {
      const url = new URL(request.url);
      const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
      const offset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);

      const result = await listEditorSessions(tx, session.organization.id, { limit, offset });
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
    requirePermission(session, PERMISSIONS.assetCreate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, createSchema);

      const editorSession = await createEditorSession(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        input,
      );

      return jsonOk({ session: editorSession }, 201);
    });
  });
}
