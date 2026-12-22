import { z } from "zod";
import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { attachRenderedAsset } from "@/modules/tools/editor";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ assetId: z.string().uuid() });

/** Vincula o PNG renderizado (upload real) como resultado atual da sessão. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.assetUpdate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, schema);

      const editorSession = await attachRenderedAsset(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
        input.assetId,
      );

      return jsonOk({ session: editorSession });
    });
  });
}
