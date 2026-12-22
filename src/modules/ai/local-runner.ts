import type { Database } from "@/db/connection";
import { aiTasks } from "@/db/schema";
import { logger } from "@/lib/logger";
import { eq } from "drizzle-orm";
import { completeAITask, queueAITask } from "./service";
import { providerRegistry } from "./providers";

/** Processa apenas a tarefa recém-criada, usando o mesmo PGlite do servidor local. */
export async function runLocalAITask(db: Database, taskId: string, model: string): Promise<void> {
  try {
    await queueAITask(db, taskId);
    const task = (await db.select().from(aiTasks).where(eq(aiTasks.id, taskId)).limit(1))[0];
    if (task?.status === "succeeded" || task?.status === "failed") return;
    if (!task?.externalId) throw new Error("Provedor não retornou o identificador da tarefa");

    const provider = providerRegistry.get(task.provider);
    if (!provider) throw new Error(`Provedor ${task.provider} indisponível`);

    const handle = {
      externalId: task.externalId,
      pollAfterMs: 3000,
      statusUrl: `https://queue.fal.run/${model}/requests/${task.externalId}/status`,
    };

    for (let attempt = 0; attempt < 200; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const result = await provider.poll(handle);
      if (result.status === "running") continue;
      await completeAITask(db, taskId, result);
      return;
    }

    throw new Error("Tempo limite aguardando a fal.ai");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error("ai.local_task_failed", { taskId, error: message });
    await completeAITask(db, taskId, {
      status: "failed",
      error: { code: "UNKNOWN", message },
    });
  }
}
