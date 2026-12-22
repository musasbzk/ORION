#!/usr/bin/env node
/**
 * Worker de tarefas de IA (Fase 3).
 * Processa tarefas pendentes e faz polling de tarefas em execução.
 * Em produção, rodar múltiplas instâncias com Redis/BullMQ.
 */

import { openDatabase, type DatabaseHandle } from "@/db/connection";
import { resolveSystemDatabaseUrl } from "@/db/client";
import { getPendingTasks, getRunningTasks, queueAITask, completeAITask } from "@/modules/ai/service";
import { providerRegistry } from "@/modules/ai/providers";
import { createFalProvider } from "@/modules/ai/fal";
import { logger } from "@/lib/logger";

const POLL_INTERVAL_MS = 5000;
const MAX_CONCURRENT_TASKS = 4;
const TASK_TIMEOUT_MS = 10 * 60 * 1000; // 10 min

let running = true;
let activeCount = 0;

async function processPendingTasks(db: DatabaseHandle) {
  if (activeCount >= MAX_CONCURRENT_TASKS) return;

  const pending = await getPendingTasks(db.db, MAX_CONCURRENT_TASKS - activeCount);
  for (const task of pending) {
    if (activeCount >= MAX_CONCURRENT_TASKS) break;

    try {
      activeCount++;
      logger.info("worker.picking_task", { taskId: task.id, type: task.type, model: `${task.provider}/${task.model}` });
      await queueAITask(db.db, task.id);
    } catch (error) {
      logger.error("worker.queue_failed", { taskId: task.id, error: error instanceof Error ? error.message : String(error) });
      activeCount--;
    }
  }
}

async function pollRunningTasks(db: DatabaseHandle) {
  const runningTasks = await getRunningTasks(db.db, 20);
  for (const task of runningTasks) {
    if (!task.externalId) continue;

    const provider = providerRegistry.get(task.provider);
    if (!provider) {
      logger.error("worker.provider_missing", { taskId: task.id, provider: task.provider });
      continue;
    }

    // Verifica timeout
    if (task.startedAt && Date.now() - task.startedAt.getTime() > TASK_TIMEOUT_MS) {
      logger.warn("worker.task_timeout", { taskId: task.id });
      await completeAITask(db.db, task.id, {
        status: "failed",
        error: { code: "TIMEOUT", message: "Tarefa excedeu tempo limite" },
      });
      continue;
    }

    const handle = {
      externalId: task.externalId,
      pollAfterMs: 0,
      statusUrl: `https://queue.fal.run/${task.model}/requests/${task.externalId}/status`,
    };

    try {
      const result = await provider.poll(handle);

      if (result.status === "succeeded" || result.status === "failed") {
        await completeAITask(db.db, task.id, result);
      }
      // Se ainda running, aguarda próximo ciclo
    } catch (error) {
      logger.error("worker.poll_failed", { taskId: task.id, error: error instanceof Error ? error.message : String(error) });
    }
  }
}

async function main() {
  // Inicializa provedores
  providerRegistry.register(createFalProvider());

  const systemUrl = resolveSystemDatabaseUrl();
  const db = await openDatabase({
    url: systemUrl,
    dataDir: systemUrl ? null : (process.env.PGLITE_DATA_DIR ?? ".data/pglite"),
  });
  logger.info("worker.started", { pid: process.pid, pollInterval: POLL_INTERVAL_MS });

  // Graceful shutdown
  process.on("SIGINT", () => {
    logger.info("worker.shutdown_signal");
    running = false;
  });
  process.on("SIGTERM", () => {
    logger.info("worker.shutdown_signal");
    running = false;
  });

  while (running) {
    const start = Date.now();

    try {
      await Promise.all([
        processPendingTasks(db),
        pollRunningTasks(db),
      ]);
    } catch (error) {
      logger.error("worker.cycle_error", { error: error instanceof Error ? error.message : String(error) });
    }

    const elapsed = Date.now() - start;
    const wait = Math.max(0, POLL_INTERVAL_MS - elapsed);
    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }

  await db.close();
  logger.info("worker.stopped");
}

main().catch((error) => {
  logger.error("worker.fatal", { error: error instanceof Error ? error.message : String(error) });
  process.exit(1);
});
