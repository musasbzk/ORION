import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import {
  removeCharacterReference,
  setPrimaryReference,
} from "@/modules/characters/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; refId: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { id, refId } = await context.params;
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.characterUpdate);

    return withTenant(db, session, async (tx) => {
      await removeCharacterReference(tx, {
        organizationId: session.organization.id,
        userId: session.user.id,
        ip: null,
      }, id, refId);

      return jsonOk({ ok: true });
    });
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; refId: string }> },
) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const { id, refId } = await context.params;
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.characterUpdate);

    return withTenant(db, session, async (tx) => {
      // Only allow setting as primary
      const body = await request.json();
      if (body.isPrimary === true) {
        await setPrimaryReference(tx, {
          organizationId: session.organization.id,
          userId: session.user.id,
          ip: null,
        }, id, refId);
      }

      return jsonOk({ ok: true });
    });
  });
}