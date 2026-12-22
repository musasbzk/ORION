import { Worker, Job } from "bullmq";
import { openDatabase } from "@/db/connection";
import { resolveSystemDatabaseUrl } from "@/db/client";
import { queueAITask, completeAITask, getAITask } from "@/modules/ai/service";
import { providerRegistry } from "@/modules/ai/providers";
import { createFalProvider } from "@/modules/ai/fal";
import { createGoogleProvider } from "@/modules/ai/google";
import { createOpenAIProvider } from "@/modules/ai/openai";
import { logger } from "@/lib/logger";
import { createRedisConnection } from "@/lib/queue";

const TASK_TIMEOUT_MS = 10 * 60 * 1000; // 10 min

/** Worker BullMQ para processar tarefas de IA. */
export function createAIWorker(): Worker<AITaskJobData> {
  const worker = new Worker<AITaskJobData>(
    "ai-tasks",
    async (job: Job<AITaskJobData>) => {
      const { taskId, type } = job.data;

      const systemUrl = resolveSystemDatabaseUrl();
      const db = await openDatabase({
        url: systemUrl,
        dataDir: systemUrl ? null : (process.env.PGLITE_DATA_DIR ?? ".data/pglite"),
      });

      try {
        if (type === "process") {
          await processTask(db, taskId);
        } else if (type === "poll") {
          await pollTask(db, taskId);
        }
      } catch (error) {
        logger.error("worker.job_failed", {
          taskId,
          type,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      } finally {
        await db.close();
      }
    },
    {
      connection: createRedisConnection(),
      concurrency: parseInt(process.env.WORKER_CONCURRENCY ?? "4"),
      limiter: {
        max: parseInt(process.env.WORKER_MAX_CONCURRENT ?? "10"),
        duration: 1000,
      },
    },
  );

  worker.on("completed", (job) => {
    logger.info("worker.job_completed", { jobId: job.id, taskId: job.data.taskId });
  });

  worker.on("failed", (job, err) => {
    logger.error("worker.job_failed", {
      jobId: job?.id,
      taskId: job?.data.taskId,
      error: err.message,
    });
  });

  worker.on("error", (err) => {
    logger.error("worker.error", { error: err.message });
  });

  return worker;
}

async function processTask(db: Awaited<ReturnType<typeof openDatabase>>, taskId: string): Promise<void> {
  await queueAITask(db.db, taskId);
}

async function pollTask(db: Awaited<ReturnType<typeof openDatabase>>, taskId: string): Promise<void> {
  const task = await getAITask(db.db, "", taskId);
  if (!task) {
    logger.warn("worker.poll_task_not_found", { taskId });
    return;
  }

  if (!task.externalId) {
    logger.warn("worker.poll_no_external_id", { taskId });
    return;
  }

  // Verifica timeout
  if (task.startedAt && Date.now() - task.startedAt.getTime() > TASK_TIMEOUT_MS) {
    logger.warn("worker.task_timeout", { taskId });
    await completeAITask(db.db, taskId, {
      status: "failed",
      error: { code: "TIMEOUT", message: "Tarefa excedeu tempo limite" },
    });
    return;
  }

  const provider = providerRegistry.get(task.provider);
  if (!provider) {
    logger.error("worker.provider_missing", { taskId, provider: task.provider });
    return;
  }

  const handle = { externalId: task.externalId, pollAfterMs: 0 };

  try {
    const result = await provider.poll(handle);

    if (result.status === "running") {
      return; // aguarda próximo ciclo
    }

    // status === "succeeded" || "failed"
    await completeAITask(db.db, taskId, result);

    // Remove job de polling repetido
    const { removePollTaskJob } = await import("@/lib/queue");
    await removePollTaskJob(taskId);
  } catch (error) {
    logger.error("worker.poll_failed", {
      taskId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Inicializa provedores e worker. */
export async function initializeWorker(): Promise<Worker<AITaskJobData>> {
  // Registra provedores
  providerRegistry.register(createFalProvider());
  providerRegistry.register(createGoogleProvider());
  providerRegistry.register(createOpenAIProvider());

  const worker = createAIWorker();

  logger.info("worker.started", {
    concurrency: worker.opts.concurrency,
    redis: process.env.REDIS_URL ?? "redis://localhost:6379",
  });

  return worker;
}

// Tipos para o worker
interface AITaskJobData {
  taskId: string;
  type: "process" | "poll" | "cleanup";
}