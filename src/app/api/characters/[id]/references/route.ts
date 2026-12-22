import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import {
  addCharacterReference,
  removeCharacterReference,
  setPrimaryReference,
} from "@/modules/characters/service";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const addSchema = z.object({
  assetId: z.string().uuid(),
  type: z.enum(["primary", "secondary", "style", "outfit"]),
  isPrimary: z.boolean().optional(),
  description: z.string().max(500).optional(),
});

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
    requirePermission(session, PERMISSIONS.characterUpdate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, addSchema);

      const reference = await addCharacterReference(tx, {
        organizationId: session.organization.id,
        userId: session.user.id,
        ip: null,
      }, id, input);

      return jsonOk({ reference }, 201);
    });
  });
}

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
      // Get character with references
      const { getCharacter } = await import("@/modules/characters/service");
      const character = await getCharacter(tx, session.organization.id, id);
      if (!character) {
        throw new Error("Personagem não encontrado");
      }

      return jsonOk({ references: character.references, primaryReference: character.primaryReference });
    });
  });
}