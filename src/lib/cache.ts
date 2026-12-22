/**
 * Cache simples em memória com TTL, preparado para swap para Redis.
 * Interface compatível com Redis para migração futura.
 */

import { RedisClientType } from "redis";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const MAX_CACHE_ENTRIES = 50_000;

let redisCacheClient: RedisClientType | null = null;
let redisCacheAvailable = false;

async function initRedisCache(): Promise<void> {
  if (redisCacheClient) return;
  
  const url = process.env.REDIS_URL?.trim();
  if (!url) return;
  
  try {
    const { createClient } = await import("redis");
    redisCacheClient = createClient({ url });
    redisCacheClient.on("error", (err: Error) => {
      console.warn("[cache] Redis error:", err.message);
      redisCacheAvailable = false;
    });
    await redisCacheClient.connect();
    redisCacheAvailable = true;
  } catch (err) {
    console.warn("[cache] Failed to connect to Redis, using memory fallback:", err instanceof Error ? err.message : String(err));
    redisCacheAvailable = false;
  }
}

export interface CacheOptions {
  ttlMs?: number;
  tags?: string[];
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  memory: boolean;
}

let cacheStats: CacheStats = { hits: 0, misses: 0, size: 0, memory: true };

export async function cacheGet<T>(key: string): Promise<T | null> {
  const prefixedKey = `cache:${key}`;
  
  if (redisCacheAvailable) {
    await initRedisCache();
    if (redisCacheClient) {
      try {
        const value = await redisCacheClient.get(prefixedKey);
        if (value !== null) {
          cacheStats.hits++;
          return JSON.parse(value) as T;
        }
      } catch (err) {
        console.warn("[cache] Redis get failed, falling back to memory:", err instanceof Error ? err.message : String(err));
        redisCacheAvailable = false;
      }
    }
  }
  
  const entry = memoryCache.get(prefixedKey);
  if (!entry) {
    cacheStats.misses++;
    return null;
  }
  
  if (entry.expiresAt <= Date.now()) {
    memoryCache.delete(prefixedKey);
    cacheStats.misses++;
    return null;
  }
  
  cacheStats.hits++;
  cacheStats.size = memoryCache.size;
  cacheStats.memory = true;
  return entry.value as T;
}

export async function cacheSet<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
  const prefixedKey = `cache:${key}`;
  const ttlMs = options.ttlMs ?? 5 * 60 * 1000;
  const expiresAt = Date.now() + ttlMs;
  
  if (redisCacheAvailable) {
    await initRedisCache();
    if (redisCacheClient) {
      try {
        const ttlSec = Math.ceil(ttlMs / 1000);
        await redisCacheClient.set(prefixedKey, JSON.stringify(value), { EX: ttlSec });
        return;
      } catch (err) {
        console.warn("[cache] Redis set failed, falling back to memory:", err instanceof Error ? err.message : String(err));
        redisCacheAvailable = false;
      }
    }
  }
  
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [k, entry] of memoryCache) {
      if (entry.expiresAt <= now) memoryCache.delete(k);
    }
    if (memoryCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = memoryCache.keys().next();
      if (!oldest.done) memoryCache.delete(oldest.value);
    }
  }
  
  memoryCache.set(prefixedKey, { value, expiresAt });
  cacheStats.size = memoryCache.size;
  cacheStats.memory = true;
}

export async function cacheDel(key: string): Promise<void> {
  const prefixedKey = `cache:${key}`;
  
  if (redisCacheAvailable && redisCacheClient) {
    try {
      await redisCacheClient.del(prefixedKey);
    } catch {
      redisCacheAvailable = false;
    }
  }
  
  memoryCache.delete(prefixedKey);
  cacheStats.size = memoryCache.size;
}

export async function cacheInvalidatePattern(pattern: string): Promise<void> {
  const regex = new RegExp(`^cache:${pattern.replace(/\*/g, '.*')}$`);
  
  if (redisCacheAvailable && redisCacheClient) {
    try {
      const keys = await redisCacheClient.keys(`cache:${pattern}`);
      if (keys.length > 0) {
        await redisCacheClient.del(keys);
      }
    } catch {
      redisCacheAvailable = false;
    }
  }
  
  for (const key of memoryCache.keys()) {
    if (regex.test(key)) memoryCache.delete(key);
  }
  cacheStats.size = memoryCache.size;
}

export async function cacheInvalidateTags(tags: string[]): Promise<void> {
  await cacheInvalidatePattern("*");
}

export function getCacheStats(): CacheStats {
  return { ...cacheStats, size: memoryCache.size };
}

export async function cacheClear(): Promise<void> {
  memoryCache.clear();
  if (redisCacheAvailable && redisCacheClient) {
    try {
      await redisCacheClient.flushAll();
    } catch {
      redisCacheAvailable = false;
    }
  }
  cacheStats = { hits: 0, misses: 0, size: 0, memory: true };
}

export async function cacheGetOrSet<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: CacheOptions = {},
): Promise<T> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) return cached;
  
  const fresh = await fetcher();
  await cacheSet(key, fresh, options);
  return fresh;
}
