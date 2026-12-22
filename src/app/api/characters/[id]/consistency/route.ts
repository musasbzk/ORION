import { getDb } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { calculateConsistencyScore, getConsistencyScores } from "@/modules/characters/service";
import { z } from "zod";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  assetId: z.string().uuid(),
  referenceAssetId: z.string().uuid().optional().nullable(),
  method: z.enum(["clip", "dinov2", "face_recognition", "manual"]),
  overallScore: z.number().min(0).max(100),
  faceScore: z.number().min(0).max(100).optional(),
  poseScore: z.number().min(0).max(100).optional(),
  clothingScore: z.number().min(0).max(100).optional(),
  styleScore: z.number().min(0).max(100).optional(),
  details: z.record(z.unknown()).optional(),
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

      const score = await calculateConsistencyScore(tx, {
        characterId: id,
        ...input,
      });

      return jsonOk({ score }, 201);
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
      const limit = parseInt(url.searchParams.get("limit") ?? "50");
      const offset = parseInt(url.searchParams.get("offset") ?? "0");

      const result = await getConsistencyScores(tx, id, limit, offset);
      return jsonOk(result);
    });
  });
}