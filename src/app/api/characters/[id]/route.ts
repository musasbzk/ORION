import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { getCharacter, updateCharacter, deleteCharacter } from "@/modules/characters/service";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(2000).optional().nullable(),
  attributes: z.record(z.unknown()).optional(),
  consistencyRecipes: z.record(z.unknown()).optional(),
  status: z.enum(["draft", "active", "archived"]).optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const { id } = await context.params;
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.characterRead);

    return withTenant(db, session, async (tx) => {
      const character = await getCharacter(tx, session.organization.id, id);
      if (!character) {
        throw new Error("Personagem não encontrado");
      }

      return jsonOk({ character });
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
    requirePermission(session, PERMISSIONS.characterUpdate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, updateSchema);

      const character = await updateCharacter(tx, {
        organizationId: session.organization.id,
        userId: session.user.id,
        ip: null,
      }, id, input);

      return jsonOk({ character });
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
    requirePermission(session, PERMISSIONS.characterDelete);

    return withTenant(db, session, async (tx) => {
      await deleteCharacter(tx, {
        organizationId: session.organization.id,
        userId: session.user.id,
        ip: null,
      }, id);

      return jsonOk({ ok: true });
    });
  });
}