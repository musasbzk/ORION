import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createCharacter, listCharacters, getCharacter } from "@/modules/characters/service";
import type { Character } from "@/db/schema";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(["person", "creature", "object", "style"]),
  description: z.string().max(2000).optional().nullable(),
  attributes: z.record(z.unknown()).optional(),
  consistencyRecipes: z.record(z.unknown()).optional(),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.characterCreate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, createSchema);

      const character = await createCharacter(tx, {
        organizationId: session.organization.id,
        userId: session.user.id,
        ip: null,
      }, input);

      return jsonOk({ character }, 201);
    });
  });
}

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const session = await requireAuth(db);
    requireTenant(session);
    requirePermission(session, PERMISSIONS.characterRead);

    return withTenant(db, session, async (tx) => {
      const url = new URL(request.url);
      const statusParam = url.searchParams.get("status");
      const status = (statusParam as Character["status"] | undefined) ?? undefined;
      const typeParam = url.searchParams.get("type");
      const type = (typeParam as Character["type"] | undefined) ?? undefined;
      const limit = parseInt(url.searchParams.get("limit") ?? "20");
      const offset = parseInt(url.searchParams.get("offset") ?? "0");

      const result = await listCharacters(tx, session.organization.id, { status, type, limit, offset });
      return jsonOk(result);
    });
  });
}