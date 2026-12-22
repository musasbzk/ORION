import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { consumeRateLimitMemorySync, resetRateLimits } from "@/lib/rate-limit";

describe("rate limit (janela fixa em memória)", () => {
  beforeEach(() => {
    resetRateLimits();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    resetRateLimits();
  });

  it("permite até o limite e bloqueia depois", () => {
    for (let index = 0; index < 3; index += 1) {
      const result = consumeRateLimitMemorySync("ip:1", 3, 60_000);
      expect(result.ok).toBe(true);
      expect(result.remaining).toBe(2 - index);
    }

    const blocked = consumeRateLimitMemorySync("ip:1", 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it("isola chaves diferentes", () => {
    consumeRateLimitMemorySync("ip:1", 1, 60_000);
    expect(consumeRateLimitMemorySync("ip:1", 1, 60_000).ok).toBe(false);
    expect(consumeRateLimitMemorySync("ip:2", 1, 60_000).ok).toBe(true);
  });

  it("libera novamente após a janela", () => {
    consumeRateLimitMemorySync("ip:1", 1, 60_000);
    expect(consumeRateLimitMemorySync("ip:1", 1, 60_000).ok).toBe(false);

    vi.advanceTimersByTime(60_001);
    const result = consumeRateLimitMemorySync("ip:1", 1, 60_000);
    expect(result.ok).toBe(true);
    expect(result.remaining).toBe(0);
  });
});
