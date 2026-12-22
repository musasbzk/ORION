import { getDb, getDatabaseHandle } from "@/db/client";
import { assertSameOrigin, handleRoute, jsonOk, parseJson } from "@/lib/api";
import { requireAuth } from "@/modules/auth/guard";
import { requirePermission, requireTenant } from "@/modules/org/context";
import { PERMISSIONS } from "@/modules/org/permissions";
import { createAITask, listAITasks, getAITask, estimateTaskCost } from "@/modules/ai/service";
import type { AITask } from "@/db/schema";
import { z } from "zod";
import { withTenant } from "@/db/context";
import { runLocalAITask } from "@/modules/ai/local-runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  type: z.enum(["image_generate", "image_edit", "image_upscale", "video_generate", "video_extend", "audio_tts", "audio_clone", "lipsync", "motion_transfer"]),
  provider: z.string().min(1),
  model: z.string().min(1),
  inputParams: z.record(z.unknown()),
});

export async function POST(request: Request) {
  return handleRoute(async () => {
    assertSameOrigin(request);

    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.taskCreate);

    const created = await withTenant(db, context, async (tx) => {
      const input = await parseJson(request, createSchema);

      const result = await createAITask(tx, {
        organizationId: context.organization.id,
        userId: context.user.id,
        type: input.type,
        provider: input.provider,
        model: input.model,
        inputParams: input.inputParams,
        ip: null,
      });

      return result;
    });

    // PGlite é embutido e usa uma única conexão. Um worker em outro processo
    // disputa o diretório do banco; no desenvolvimento, executamos no servidor.
    if ((await getDatabaseHandle()).dialect === "pglite") {
      void runLocalAITask(db, created.task.id, created.task.model);
    }

    return jsonOk({ task: created.task, estimatedCredits: created.estimatedCredits }, 201);
  });
}

export async function GET(request: Request) {
  return handleRoute(async () => {
    const db = await getDb();
    const context = await requireAuth(db);
    requireTenant(context);
    requirePermission(context, PERMISSIONS.taskRead);

    return withTenant(db, context, async (tx) => {
      const url = new URL(request.url);
      const statusParam = url.searchParams.get("status");
      const status = (statusParam as AITask["status"] | undefined) ?? undefined;
      const typeParam = url.searchParams.get("type");
      const type = (typeParam as AITask["type"] | undefined) ?? undefined;
      const limit = parseInt(url.searchParams.get("limit") ?? "20");
      const offset = parseInt(url.searchParams.get("offset") ?? "0");

      const result = await listAITasks(tx, context.organization.id, { status, type, limit, offset });
      return jsonOk(result);
    });
  });
}
