import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { getCharacterIdentityKit } from "@/modules/characters/service";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
      const identityKit = await getCharacterIdentityKit(tx, session.organization.id, id);
      if (!identityKit) {
        throw new Error("Personagem não encontrado");
      }

      return jsonOk({ identityKit });
    });
  });
}