/**
 * Rate limit com Redis (janela deslizante).
 *
 * Usa ioredis com conexão lazy. Em desenvolvimento sem Redis, faz fallback
 * para rate limit em memória (com aviso no log).
 */

import { createClient, type RedisClientType } from "redis";

interface Entry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, Entry>();
const MAX_MEMORY_ENTRIES = 10_000;

let redisClient: RedisClientType | null = null;
let redisAvailable = false;

async function getRedisClient(): Promise<RedisClientType | null> {
  if (redisClient) return redisClient;
  
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    return null;
  }
  
  try {
    redisClient = createClient({ url });
    redisClient.on("error", (err: Error) => {
      console.warn("[rate-limit] Redis error:", err.message);
      redisAvailable = false;
    });
    await redisClient.connect();
    redisAvailable = true;
    return redisClient;
  } catch (err) {
    console.warn("[rate-limit] Failed to connect to Redis, using memory fallback:", err instanceof Error ? err.message : String(err));
    redisAvailable = false;
    return null;
  }
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Consome um slot do rate limit usando Redis (sliding window log) 
 * com fallback para memória.
 */
export async function consumeRateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const now = Date.now();
  const windowSec = Math.ceil(windowMs / 1000);
  const redisKey = `ratelimit:${key}`;
  
  // Tenta Redis primeiro
  if (redisAvailable) {
    const client = await getRedisClient();
    if (client) {
      try {
        // Sliding window usando sorted set (timestamp como score)
        const pipeline = client.multi();
        pipeline.zRemRangeByScore(redisKey, 0, now - windowMs);
        pipeline.zCard(redisKey);
        pipeline.zAdd(redisKey, { score: now, value: `${now}:${Math.random()}` });
        pipeline.expire(redisKey, windowSec);
        const results = await pipeline.exec();
        
        const currentCount = Number((results[1] as unknown) ?? 0);
        const remaining = Math.max(0, limit - currentCount - 1);
        
        if (currentCount >= limit) {
          // Busca o timestamp mais antigo para calcular retry
          const oldest = await client.zRange(redisKey, 0, 0, { withScores: true } as any);
          const resetAt = oldest.length > 0 ? Number((oldest[0] as any).score) : now + windowMs;
          return {
            ok: false,
            remaining: 0,
            retryAfterSeconds: Math.max(1, Math.ceil((resetAt + windowMs - now) / 1000)),
          };
        }
        
        return { ok: true, remaining, retryAfterSeconds: 0 };
      } catch (err) {
        console.warn("[rate-limit] Redis operation failed, falling back to memory:", err instanceof Error ? err.message : String(err));
        redisAvailable = false;
      }
    }
  }
  
  // Fallback para memória
  return consumeRateLimitMemory(key, limit, windowMs, now);
}

/**
 * Rate limit puramente em memória (para testes e dev sem Redis).
 * Janela fixa, síncrono.
 */
export function consumeRateLimitMemorySync(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  return consumeRateLimitMemory(key, limit, windowMs, now);
}

function consumeRateLimitMemory(key: string, limit: number, windowMs: number, now: number): RateLimitResult {
  const current = memoryBuckets.get(key);

  if (!current || current.resetAt <= now) {
    if (memoryBuckets.size >= MAX_MEMORY_ENTRIES && !current) {
      for (const [entryKey, entry] of memoryBuckets) {
        if (entry.resetAt <= now) memoryBuckets.delete(entryKey);
      }
      if (memoryBuckets.size >= MAX_MEMORY_ENTRIES) {
        const oldest = memoryBuckets.keys().next();
        if (!oldest.done) memoryBuckets.delete(oldest.value);
      }
    }

    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: Math.max(0, limit - 1), retryAfterSeconds: 0 };
  }

  current.count += 1;
  const remaining = Math.max(0, limit - current.count);

  if (current.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  return { ok: true, remaining, retryAfterSeconds: 0 };
}

export function resetRateLimits(): void {
  memoryBuckets.clear();
}
