import { afterEach, describe, expect, it, vi } from "vitest";
import { createFalProvider } from "@/modules/ai/fal";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.FAL_KEY;
});

describe("fal queue adapter", () => {
  it("submete ao endpoint de fila e busca o resultado após concluir", async () => {
    process.env.FAL_KEY = "test-key";
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ request_id: "request-1", status: "IN_QUEUE" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: "COMPLETED" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ images: [{ url: "https://example.com/result.png", content_type: "image/png" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const provider = createFalProvider();
    const handle = await provider.submit("fal-ai/flux-pro/v1.1-ultra", { prompt: "Uma paisagem", duration: "5" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://queue.fal.run/fal-ai/flux-pro/v1.1-ultra");
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body)).toEqual({ prompt: "Uma paisagem" });
    expect(handle.statusUrl).toBe("https://queue.fal.run/fal-ai/flux-pro/v1.1-ultra/requests/request-1/status");

    const result = await provider.poll(handle);
    expect(result.status).toBe("succeeded");
    expect(result.result?.assets[0]?.url).toBe("https://example.com/result.png");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(handle.statusUrl);
    expect(fetchMock.mock.calls[2]?.[0]).toBe("https://queue.fal.run/fal-ai/flux-pro/v1.1-ultra/requests/request-1");
  });
});
