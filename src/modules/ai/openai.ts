import type { AIModelSpec, AIProvider } from "./providers";

const MODEL = "gpt-image-2.6-flare";
const models: AIModelSpec[] = [{ provider: "openai", modelId: MODEL, name: "GPT Image 2.6 Flare", type: "image_generate", capabilities: ["text-to-image"], inputSchema: { type: "object", properties: { prompt: { type: "string" } }, required: ["prompt"] }, supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"] }];

function size(ratio?: string): string {
  if (ratio === "1:1") return "1024x1024";
  if (ratio === "9:16" || ratio === "3:4") return "1024x1536";
  return "1536x1024";
}

export function createOpenAIProvider(): AIProvider {
  return {
    name: "openai", capabilities: ["text-to-image"], supportedModels: models,
    validateInput(modelId, input) {
      const errors: string[] = [];
      if (modelId !== MODEL) errors.push("Modelo OpenAI não suportado");
      if (!input.prompt?.trim()) errors.push("Prompt obrigatório");
      if (input.imageUrl) errors.push("Este modelo gera apenas a partir de texto");
      if ((input.numImages ?? 1) !== 1) errors.push("Este modelo gera uma imagem por tarefa");
      return { valid: !errors.length, normalized: input, errors };
    },
    async submit(modelId, input) {
      const key = process.env.OPENAI_API_KEY?.trim();
      if (!key) throw new Error("OPENAI_API_KEY não configurada");
      if (modelId !== MODEL) throw new Error("Modelo OpenAI não suportado");
      const response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: MODEL, prompt: input.prompt, n: 1, size: size(input.aspectRatio), output_format: "png" }),
        signal: AbortSignal.timeout(180_000),
      });
      const data = await response.json() as { data?: Array<{ b64_json?: string }>; error?: { message?: string } };
      if (!response.ok) throw new Error(`OpenAI API ${response.status}: ${data.error?.message ?? "falha na geração"}`);
      const image = data.data?.[0]?.b64_json;
      if (!image) throw new Error("OpenAI não retornou uma imagem");
      return { externalId: crypto.randomUUID(), pollAfterMs: 0, immediateResult: { assets: [{ url: `data:image/png;base64,${image}`, mimeType: "image/png" }] } };
    },
    async poll() { return { status: "failed", error: { code: "UNKNOWN", message: "Resultado síncrono já processado" } }; },
    estimateCost() { return 12; },
    async health() { return process.env.OPENAI_API_KEY?.trim() ? "ok" : "down"; },
  };
}
