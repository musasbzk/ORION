import { afterEach, describe, expect, it, vi } from "vitest";
import { createGoogleProvider } from "@/modules/ai/google";
import { createOpenAIProvider } from "@/modules/ai/openai";
import { createNvidiaProvider } from "@/modules/ai/nvidia";

afterEach(() => vi.unstubAllGlobals());

describe("provedores de imagem síncronos", () => {
  it("Google preserva a imagem retornada pela Interactions API", async () => {
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "google-1", steps: [{ type: "model_output", content: [{ type: "image", data: "AQID", mime_type: "image/png" }] }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createGoogleProvider().submit("gemini-3.1-flash-image", { prompt: "uma casa" });
    expect(result.immediateResult?.assets[0]?.url).toBe("data:image/png;base64,AQID");
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).model).toBe("gemini-3.1-flash-image");
  });

  it("OpenAI preserva a imagem base64", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json: "AQID" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createOpenAIProvider().submit("gpt-image-2.6-flare", { prompt: "uma casa", aspectRatio: "9:16" });
    expect(result.immediateResult?.assets[0]?.url).toBe("data:image/png;base64,AQID");
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).size).toBe("1024x1536");
  });

  it("NVIDIA preserva o JPEG e recusa resultado filtrado", async () => {
    vi.stubEnv("NVIDIA_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ artifacts: [{ base64: "AQID", finishReason: "SUCCESS" }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ artifacts: [{ base64: "AQID", finishReason: "CONTENT_FILTERED" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = createNvidiaProvider();
    const result = await provider.submit("black-forest-labs/flux.2-klein-4b", { prompt: "uma casa", aspectRatio: "16:9" });
    expect(result.immediateResult?.assets[0]?.url).toBe("data:image/jpeg;base64,AQID");
    const requestBody = JSON.parse(fetchMock.mock.calls[0]![1].body);
    expect(requestBody).not.toHaveProperty("mode");
    expect(requestBody).toMatchObject({ width: 1344, height: 768 });
    await expect(provider.submit("black-forest-labs/flux.2-klein-4b", { prompt: "uma casa" })).rejects.toThrow("CONTENT_FILTERED");
  });
});
