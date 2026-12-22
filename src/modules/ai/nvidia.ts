import type { AIModelSpec, AIProvider } from "./providers";

const MODEL = "black-forest-labs/flux.2-klein-4b";
const models: AIModelSpec[] = [{ provider: "nvidia", modelId: MODEL, name: "FLUX.2 Klein 4B (NVIDIA)", type: "image_generate", capabilities: ["text-to-image"], inputSchema: { type: "object", properties: { prompt: { type: "string" } }, required: ["prompt"] }, maxResolution: "1344x1344", supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"] }];

function dimensions(ratio?: string): { width: number; height: number } {
  if (ratio === "16:9") return { width: 1344, height: 768 };
  if (ratio === "9:16") return { width: 768, height: 1344 };
  if (ratio === "4:3") return { width: 1216, height: 896 };
  if (ratio === "3:4") return { width: 896, height: 1216 };
  return { width: 1024, height: 1024 };
}

export function createNvidiaProvider(): AIProvider {
  return {
    name: "nvidia", capabilities: ["text-to-image"], supportedModels: models,
    validateInput(modelId, input) {
      const errors: string[] = [];
      if (modelId !== MODEL) errors.push("Modelo NVIDIA não suportado");
      if (!input.prompt?.trim()) errors.push("Prompt obrigatório");
      if (input.imageUrl) errors.push("Este modelo gera apenas a partir de texto");
      if ((input.numImages ?? 1) !== 1) errors.push("Este modelo gera uma imagem por tarefa");
      return { valid: !errors.length, normalized: input, errors };
    },
    async submit(modelId, input) {
      const key = process.env.NVIDIA_API_KEY?.trim();
      if (!key) throw new Error("NVIDIA_API_KEY não configurada");
      if (modelId !== MODEL) throw new Error("Modelo NVIDIA não suportado");
      const response = await fetch("https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.2-klein-4b", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ prompt: input.prompt, samples: 1, steps: 4, ...dimensions(input.aspectRatio) }),
        signal: AbortSignal.timeout(180_000),
      });
      const data = await response.json() as { artifacts?: Array<{ base64?: string; finishReason?: string }>; detail?: string | Array<{ msg?: string; loc?: Array<string | number> }> };
      if (!response.ok) {
        const detail = Array.isArray(data.detail)
          ? data.detail.map((issue) => `${issue.loc?.join(".") ?? "requisição"}: ${issue.msg ?? "inválido"}`).join("; ")
          : data.detail;
        throw new Error(`NVIDIA API ${response.status}: ${detail || "falha na geração"}`);
      }
      const image = data.artifacts?.[0];
      if (!image?.base64 || image.finishReason !== "SUCCESS") throw new Error(`NVIDIA não retornou uma imagem: ${image?.finishReason ?? "sem resultado"}`);
      return { externalId: crypto.randomUUID(), pollAfterMs: 0, immediateResult: { assets: [{ url: `data:image/jpeg;base64,${image.base64}`, mimeType: "image/jpeg" }] } };
    },
    async poll() { return { status: "failed", error: { code: "UNKNOWN", message: "Resultado síncrono já processado" } }; },
    estimateCost() { return 6; },
    async health() { return process.env.NVIDIA_API_KEY?.trim() ? "ok" : "down"; },
  };
}
