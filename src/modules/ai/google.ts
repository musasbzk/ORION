import type { AIModelSpec, AIProvider } from "./providers";

const MODEL = "gemini-3.1-flash-image";
const models: AIModelSpec[] = [{ provider: "google", modelId: MODEL, name: "Gemini 3.1 Flash Image (AI Studio)", type: "image_generate", capabilities: ["text-to-image"], inputSchema: { type: "object", properties: { prompt: { type: "string" } }, required: ["prompt"] }, supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"] }];

export function createGoogleProvider(): AIProvider {
  return {
    name: "google", capabilities: ["text-to-image"], supportedModels: models,
    validateInput(modelId, input) {
      const errors: string[] = [];
      if (modelId !== MODEL) errors.push("Modelo Google não suportado");
      if (!input.prompt?.trim()) errors.push("Prompt obrigatório");
      if (input.imageUrl) errors.push("Este modelo gera apenas a partir de texto");
      if ((input.numImages ?? 1) !== 1) errors.push("Este modelo gera uma imagem por tarefa");
      return { valid: !errors.length, normalized: input, errors };
    },
    async submit(modelId, input) {
      const key = process.env.GOOGLE_API_KEY?.trim();
      if (!key) throw new Error("GOOGLE_API_KEY não configurada");
      if (modelId !== MODEL) throw new Error("Modelo Google não suportado");
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ model: MODEL, input: [{ type: "text", text: input.prompt }] }),
        signal: AbortSignal.timeout(180_000),
      });
      const data = await response.json() as { id?: string; error?: { message?: string }; steps?: Array<{ type: string; content?: Array<{ type: string; data?: string; mime_type?: string }> }> };
      if (!response.ok) throw new Error(`Google API ${response.status}: ${data.error?.message ?? "falha na geração"}`);
      const images = data.steps?.flatMap((step) => step.type === "model_output" ? (step.content ?? []) : []).filter((item) => item.type === "image" && item.data) ?? [];
      if (!images.length) throw new Error("Google não retornou uma imagem");
      return { externalId: data.id ?? crypto.randomUUID(), pollAfterMs: 0, immediateResult: { assets: images.map((item) => ({ url: `data:${item.mime_type ?? "image/png"};base64,${item.data}`, mimeType: item.mime_type ?? "image/png" })) } };
    },
    async poll() { return { status: "failed", error: { code: "UNKNOWN", message: "Resultado síncrono já processado" } }; },
    estimateCost() { return 8; },
    async health() { return process.env.GOOGLE_API_KEY?.trim() ? "ok" : "down"; },
  };
}
