import Redis from "ioredis";
import { Queue, Worker, Job } from "bullmq";
import { logger } from "@/lib/logger";

/** Conexão Redis (usa ioredis). */
export function createRedisConnection(): Redis {
  const url = process.env.REDIS_URL ?? "redis://localhost:6379";
  const redis = new Redis(url, {
    maxRetriesPerRequest: 3,
    retryStrategy: (times) => {
      if (times > 3) {
        logger.error("redis.connection_failed", { times });
        return null;
      }
      return Math.min(times * 200, 2000);
    },
    lazyConnect: true,
  });

  redis.on("error", (err) => {
    logger.error("redis.error", { error: err.message });
  });

  redis.on("connect", () => {
    logger.info("redis.connected");
  });

  return redis;
}

/** Queues BullMQ. */
export const aiTaskQueue = new Queue("ai-tasks", {
  connection: createRedisConnection(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
    removeOnComplete: 100,
    removeOnFail: 50,
  },
});

/** Tipos de job. */
export interface AITaskJobData {
  taskId: string;
  type: "process" | "poll" | "cleanup";
}

/** Inicializa queues (chamado no bootstrap da aplicação). */
export async function initializeQueues(): Promise<void> {
  await aiTaskQueue.waitUntilReady();
  logger.info("queues.initialized", { queue: "ai-tasks" });
}

/** Adiciona job de processamento de tarefa. */
export async function addProcessTaskJob(taskId: string): Promise<void> {
  await aiTaskQueue.add("process", { taskId, type: "process" }, {
    jobId: `process-${taskId}`,
  });
}

/** Adiciona job de polling de tarefa. */
export async function addPollTaskJob(taskId: string): Promise<void> {
  await aiTaskQueue.add("poll", { taskId, type: "poll" }, {
    jobId: `poll-${taskId}`,
    delay: 3000,
    repeat: {
      every: 5000,
      limit: 120, // 10 min max (5s * 120)
    },
  } as any);
}

/** Remove job de polling ao completar. */
export async function removePollTaskJob(taskId: string): Promise<void> {
  await aiTaskQueue.remove(`poll-${taskId}`);
}

/** Graceful shutdown das queues. */
export async function shutdownQueues(): Promise<void> {
  await aiTaskQueue.close();
  logger.info("queues.shutdown");
}