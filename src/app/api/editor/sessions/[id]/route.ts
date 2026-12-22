import { z } from "zod";
import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import {
  deleteEditorSession,
  getEditorSession,
  updateEditorSession,
} from "@/modules/tools/editor";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().max(120).optional(),
  status: z.enum(["editing", "saved", "archived"]).optional(),
  operations: z.array(z.unknown()).optional(),
  currentAssetId: z.string().uuid().nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.assetRead);

    return withTenant(db, session, async (tx) => {
      const editorSession = await getEditorSession(tx, session.organization.id, id);
      return jsonOk({ session: editorSession });
    });
  });
}

export async function PATCH(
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
      const input = await parseJson(request, updateSchema);

      const editorSession = await updateEditorSession(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
        input,
      );

      return jsonOk({ session: editorSession });
    });
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { id } = await context.params;

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.assetDelete);

    return withTenant(db, session, async (tx) => {
      await deleteEditorSession(
        tx,
        {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        },
        id,
      );

      return jsonOk({ ok: true });
    });
  });
}
