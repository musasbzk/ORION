import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { recordCharacterVariation, getCharacterVariations } from "@/modules/characters/service";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  baseAssetId: z.string().uuid(),
  variationAssetId: z.string().uuid(),
  variationType: z.enum(["outfit", "pose", "expression", "lighting", "background", "style_transfer"]),
  prompt: z.string().min(1).max(2000),
  negativePrompt: z.string().max(2000).optional().nullable(),
  parameters: z.record(z.unknown()),
  modelId: z.string().min(1),
  provider: z.string().min(1),
  consistencyScore: z.number().min(0).max(100).optional(),
  metadata: z.record(z.unknown()).optional(),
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
    requirePermission(session, PERMISSIONS.characterCreate);

    return withTenant(db, session, async (tx) => {
      const input = await parseJson(request, createSchema);

      const variation = await recordCharacterVariation(tx, {
        organizationId: session.organization.id,
        userId: session.user.id,
        ip: null,
      }, {
        characterId: id,
        ...input,
      });

      return jsonOk({ variation }, 201);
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
      const url = new URL(request.url);
      const limit = parseInt(url.searchParams.get("limit") ?? "20");
      const offset = parseInt(url.searchParams.get("offset") ?? "0");

      const result = await getCharacterVariations(tx, session.organization.id, id, limit, offset);
      return jsonOk(result);
    });
  });
}