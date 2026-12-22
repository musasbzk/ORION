import { getDb } from "@/db/client";
import { handleRoute, jsonOk } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { listAvailableModels } from "@/modules/ai/service";
import type { AIModel } from "@/db/schema";
import { withTenant } from "@/db/context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.taskCreate);

    return withTenant(db, context, async (tx) => {
      // pode listar modelos se pode criar tarefas

      const url = new URL(request.url);
      const typeParam = url.searchParams.get("type");
      const type = (typeParam as AIModel["type"] | undefined) ?? undefined;

      const models = await listAvailableModels(tx, type);
      return jsonOk({ models });
    });
  });
}