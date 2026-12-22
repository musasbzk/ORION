import type {
  AIProvider,
  AIModelSpec,
  Capability,
  TaskInput,
  TaskHandle,
  TaskResult,
  ProviderError,
} from "./providers";
import { PHASE5_MODELS, mergePhase5Models } from "./phase5-models";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Adapter para FAL.ai (agregador).
 * Documentação: https://fal.ai/models
 * Requer FAL_KEY no ambiente.
 */

const FAL_BASE_URL = "https://queue.fal.run";

interface FalQueueResponse {
  request_id: string;
  status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
  response_url?: string;
}

interface FalResultResponse {
  status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED";
  error?: string;
}

const BASE_FAL_MODELS: AIModelSpec[] = [
  {
    provider: "fal",
    modelId: "fal-ai/flux-pro",
    name: "FLUX Pro",
    type: "image_generate",
    capabilities: ["text-to-image", "image-to-image"],
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string" },
        image_url: { type: "string", format: "uri" },
        strength: { type: "number", minimum: 0, maximum: 1 },
        aspect_ratio: { type: "string", enum: ["1:1", "16:9", "9:16", "4:3", "3:4"] },
        num_images: { type: "integer", minimum: 1, maximum: 4, default: 1 },
        enable_safety_checker: { type: "boolean", default: true },
      },
      required: ["prompt"],
    },
    maxResolution: "1024x1024",
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  },
  {
    provider: "fal",
    modelId: "fal-ai/flux-pro/v1.1-ultra",
    name: "FLUX Pro Ultra",
    type: "image_generate",
    capabilities: ["text-to-image", "image-to-image"],
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string" },
        image_url: { type: "string", format: "uri" },
        strength: { type: "number", minimum: 0, maximum: 1 },
        aspect_ratio: { type: "string", enum: ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9"] },
        num_images: { type: "integer", minimum: 1, maximum: 4, default: 1 },
      },
      required: ["prompt"],
    },
    maxResolution: "2048x2048",
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9"],
  },
  {
    provider: "fal",
    modelId: "fal-ai/flux-lora",
    name: "FLUX LoRA (Personagens)",
    type: "image_generate",
    capabilities: ["text-to-image", "character-consistency"],
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string" },
        lora_url: { type: "string", format: "uri" },
        lora_scale: { type: "number", minimum: 0, maximum: 2, default: 1 },
        aspect_ratio: { type: "string", enum: ["1:1", "16:9", "9:16", "4:3", "3:4"] },
        num_images: { type: "integer", minimum: 1, maximum: 4, default: 1 },
      },
      required: ["prompt", "lora_url"],
    },
    maxResolution: "1024x1024",
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  },
  {
    provider: "fal",
    modelId: "fal-ai/kling-video/v1.6/pro",
    name: "Kling 1.6 Pro",
    type: "video_generate",
    capabilities: ["image-to-video"],
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string" },
        image_url: { type: "string", format: "uri" },
        duration: { type: "string", enum: ["5", "10"] },
        aspect_ratio: { type: "string", enum: ["16:9", "9:16", "1:1"] },
        cfg_scale: { type: "number", minimum: 0, maximum: 10, default: 0.5 },
      },
      required: ["prompt", "image_url"],
    },
    maxResolution: "1280x720",
    maxDurationSeconds: 10,
    supportedAspectRatios: ["16:9", "9:16", "1:1"],
  },
  {
    provider: "fal",
    modelId: "fal-ai/veo2",
    name: "Veo 2 (Google)",
    type: "video_generate",
    capabilities: ["image-to-video", "text-to-video"],
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string" },
        image_url: { type: "string", format: "uri" },
        duration: { type: "integer", minimum: 5, maximum: 8, default: 8 },
        aspect_ratio: { type: "string", enum: ["16:9", "9:16"] },
      },
      required: ["prompt"],
    },
    maxResolution: "1920x1080",
    maxDurationSeconds: 8,
    supportedAspectRatios: ["16:9", "9:16"],
  },
  {
    provider: "fal",
    modelId: "fal-ai/upscaler",
    name: "ESRGAN Upscaler",
    type: "image_upscale",
    capabilities: ["upscale"],
    inputSchema: {
      type: "object",
      properties: {
        image_url: { type: "string", format: "uri" },
        scale: { type: "integer", enum: [2, 4], default: 4 },
      },
      required: ["image_url"],
    },
    maxResolution: "4096x4096",
  },
];

const COST_PER_MODEL: Record<string, Record<string, number>> = {
  "fal-ai/flux-pro": { generate: 5, edit: 8 },
  "fal-ai/flux-pro/v1.1-ultra": { generate: 12, edit: 15 },
  "fal-ai/flux-lora": { generate: 10 },
  "fal-ai/kling-video/v1.6/pro": { video_generate: 15 }, // por segundo
  "fal-ai/veo2": { video_generate: 20 }, // por segundo
  "fal-ai/upscaler": { upscale: 3 },
};

/** Modelos da Fase 5 + custos declarados no catálogo único. */
const FAL_MODELS: AIModelSpec[] = mergePhase5Models(BASE_FAL_MODELS);

const PHASE5_COSTS: Record<string, { unit: string; cost: number; assumedDurationSeconds?: number }> = {};
for (const entry of PHASE5_MODELS) {
  const cost = entry.costs[0];
  if (!cost) continue;
  PHASE5_COSTS[entry.spec.modelId] = {
    unit: cost.unit,
    cost: cost.costCredits,
    assumedDurationSeconds: entry.assumedDurationSeconds,
  };
}

function getFalKey(): string {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("FAL_KEY não configurada");
  return key;
}

async function falRequest<T>(url: string, body: unknown, method = "POST"): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Key ${getFalKey()}`,
      "Content-Type": "application/json",
    },
    body: method !== "GET" ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`FAL API error: ${response.status} ${error}`);
  }

  return response.json();
}

export function createFalProvider(): AIProvider {
  return {
    name: "fal",
    capabilities: [
      "text-to-image",
      "image-to-image",
      "character-consistency",
      "image-to-video",
      "upscale",
    ],
    supportedModels: FAL_MODELS,

    validateInput(modelId, input) {
      const model = FAL_MODELS.find((m) => m.modelId === modelId);
      if (!model) return { valid: false, normalized: input, errors: [`Modelo ${modelId} não encontrado`] };

      // Validação básica - em produção usar Zod com o inputSchema
      if (!input.prompt && model.capabilities.includes("text-to-image") && !input.imageUrl) {
        return { valid: false, normalized: input, errors: ["Prompt é obrigatório para geração de imagem"] };
      }
      if (model.capabilities.includes("image-to-video") && !input.imageUrl) {
        return { valid: false, normalized: input, errors: ["Imagem de referência obrigatória para image-to-video"] };
      }
      if (modelId === "fal-ai/flux-lora" && !input.loraUrl) {
        return { valid: false, normalized: input, errors: ["LoRA URL obrigatório para FLUX LoRA"] };
      }

      // Fase 5 — validações específicas por ferramenta
      if (modelId === "fal-ai/kling-video/v1.6/standard/motion-control") {
        if (!input.imageUrl) return { valid: false, normalized: input, errors: ["Imagem do personagem é obrigatória"] };
        if (!input.videoUrl) return { valid: false, normalized: input, errors: ["Vídeo de referência é obrigatório"] };
      }
      if (modelId === "fal-ai/sync-lipsync") {
        if (!input.videoUrl) return { valid: false, normalized: input, errors: ["Vídeo é obrigatório no lipsync"] };
        if (!input.audioUrl) return { valid: false, normalized: input, errors: ["Áudio é obrigatório no lipsync"] };
      }
      if (modelId === "fal-ai/playht/tts/v3") {
        const text = typeof input.text === "string" ? input.text.trim() : "";
        if (!text) return { valid: false, normalized: input, errors: ["Texto é obrigatório para narração"] };
        if (text.length > 5000) return { valid: false, normalized: input, errors: ["Texto excede 5.000 caracteres"] };
        if (input.speed !== undefined && (typeof input.speed !== "number" || input.speed < 0.5 || input.speed > 2)) {
          return { valid: false, normalized: input, errors: ["Velocidade deve ficar entre 0.5 e 2"] };
        }
      }
      if (modelId === "fal-ai/flux-pro/v1/fill") {
        if (!input.prompt) return { valid: false, normalized: input, errors: ["Prompt é obrigatório no inpainting"] };
        if (!input.imageUrl) return { valid: false, normalized: input, errors: ["Imagem base é obrigatória no inpainting"] };
        if (!input.maskUrl) return { valid: false, normalized: input, errors: ["Máscara é obrigatória no inpainting"] };
      }
      if (modelId === "fal-ai/topaz/upscale/video" && !input.videoUrl) {
        return { valid: false, normalized: input, errors: ["Vídeo é obrigatório no upscale de vídeo"] };
      }

      return { valid: true, normalized: input };
    },

    async submit(modelId, input) {
      const model = FAL_MODELS.find((m) => m.modelId === modelId);
      if (!model) throw new Error(`Modelo ${modelId} não suportado`);

      // Mapear parâmetros de domínio para formato FAL
      const payload = mapToFalPayload(modelId, input);

      const result = await falRequest<FalQueueResponse>(`${FAL_BASE_URL}/${modelId}`, payload);
      return {
        externalId: result.request_id,
        pollAfterMs: 3000,
        statusUrl: result.response_url?.replace(/\/requests\/[^/]+$/, `/requests/${result.request_id}/status`)
          ?? `${FAL_BASE_URL}/${modelId}/requests/${result.request_id}/status`,
      };
    },

    async poll(handle) {
      if (!handle.statusUrl) throw new Error("URL de status da tarefa ausente");
      const result = await falRequest<FalResultResponse>(handle.statusUrl, {}, "GET");

      if (result.status === "IN_QUEUE" || result.status === "IN_PROGRESS") {
        return { status: "running" };
      }

      if (result.error) {
        return {
          status: "failed",
          error: { code: "PROVIDER_DOWN", message: result.error, providerError: result },
        };
      }

      // Extrair assets do resultado
      const response = await falRequest<Record<string, unknown>>(handle.statusUrl.replace(/\/status$/, ""), {}, "GET");
      const assets = extractAssetsFromFalResponse(response);
      return { status: "succeeded", result: { assets, providerMetadata: response } };
    },

    estimateCost(modelId, input) {
      // Fase 5: custos declarados no catálogo (por segundo, execução ou caractere)
      const phase5 = PHASE5_COSTS[modelId];
      if (phase5) {
        if (phase5.unit === "per_second") {
          const duration = normalizeDuration(input.duration) ?? phase5.assumedDurationSeconds ?? 5;
          return Math.max(1, Math.ceil(phase5.cost * duration));
        }
        if (phase5.unit === "per_character") {
          const text = typeof input.text === "string" ? input.text : "";
          const thousands = Math.max(1, Math.ceil(text.length / 1000));
          return Math.max(1, Math.ceil(phase5.cost * thousands));
        }
        return Math.max(1, Math.ceil(phase5.cost));
      }

      const modelCosts = COST_PER_MODEL[modelId];
      if (!modelCosts) return 0;

      // Upscale de imagem é custo fixo por imagem
      if (modelId === "fal-ai/upscaler") {
        return Math.max(1, modelCosts.upscale ?? 3);
      }

      // Para vídeo, custo por segundo
      if (modelId.startsWith("fal-ai/kling") || modelId.startsWith("fal-ai/veo")) {
        const duration = normalizeDuration(input.duration) ?? 5;
        return (modelCosts.video_generate ?? 0) * duration;
      }

      // Para imagem, custo por imagem
      const numImages = input.numImages ?? 1;
      const op = input.imageUrl ? "edit" : "generate";
      return (modelCosts[op] ?? 0) * numImages;
    },

    async health() {
      try {
        // Teste simples de conectividade
        await fetch("https://fal.run", { method: "HEAD", signal: AbortSignal.timeout(5000) });
        return "ok";
      } catch {
        return "down";
      }
    },

    /** Verifica assinatura HMAC do webhook FAL. */
    verifyWebhookSignature(payload: string | Buffer, signature: string): boolean {
      const webhookSecret = process.env.FAL_WEBHOOK_SECRET;
      if (!webhookSecret) return false;

      const expectedSignature = createHmac("sha256", webhookSecret)
        .update(payload)
        .digest("hex");

      const providedSignature = signature.replace("sha256=", "");
      return timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(providedSignature));
    },

    /** Processa webhook do FAL com verificação de assinatura. */
    parseWebhook(payload: Record<string, unknown>, signature?: string): {
      handle: TaskHandle;
      status: "succeeded" | "failed";
      result?: TaskResult;
      error?: ProviderError;
    } {
      // Verifica assinatura se fornecida
      if (signature && this.verifyWebhookSignature) {
        const rawPayload = JSON.stringify(payload);
        if (!this.verifyWebhookSignature(rawPayload, signature)) {
          return {
            handle: { externalId: "", pollAfterMs: 0 },
            status: "failed",
            error: { code: "INVALID_INPUT", message: "Assinatura de webhook inválida" },
          };
        }
      }

      const data = payload as { request_id: string; status: string; response?: Record<string, unknown>; error?: string };
      const handle: TaskHandle = { externalId: data.request_id, pollAfterMs: 0 };

      if (data.status === "COMPLETED") {
        return {
          handle,
          status: "succeeded",
          result: { assets: extractAssetsFromFalResponse(data.response ?? {}), creditsUsed: 0, providerMetadata: data.response },
        };
      }

      return {
        handle,
        status: "failed",
        error: { code: "PROVIDER_DOWN", message: data.error ?? "Falha no provedor", providerError: data },
      };
    },
  };
}

function mapToFalPayload(modelId: string, input: TaskInput): Record<string, unknown> {
  if (modelId === "fal-ai/flux-pro/v1.1-ultra") {
    return {
      prompt: input.prompt,
      ...(input.aspectRatio ? { aspect_ratio: input.aspectRatio } : {}),
      ...(input.numImages ? { num_images: input.numImages } : {}),
      ...(input.imageUrl ? { image_url: input.imageUrl } : {}),
      ...(input.imageUrl && input.strength !== undefined
        ? { image_prompt_strength: input.strength }
        : {}),
    };
  }

  const payload: Record<string, unknown> = {};

  if (input.prompt) payload.prompt = input.prompt;
  if (input.negativePrompt) payload.negative_prompt = input.negativePrompt;
  if (input.imageUrl) payload.image_url = input.imageUrl;
  if (input.imageUrls?.length) payload.image_urls = input.imageUrls;
  if (input.videoUrl) payload.video_url = input.videoUrl;
  if (input.audioUrl) payload.audio_url = input.audioUrl;
  if (input.text) payload.text = input.text;
  if (input.voice) payload.voice = input.voice;
  if (input.language) payload.language = input.language;
  if (input.speed !== undefined) payload.speed = input.speed;
  if (input.keepOriginalSound !== undefined) payload.keep_original_sound = input.keepOriginalSound;
  if (input.maskUrl) payload.mask_url = input.maskUrl;
  if (input.loraUrl) payload.lora_url = input.loraUrl;
  if (input.loraScale !== undefined) payload.lora_scale = input.loraScale;
  if (input.aspectRatio) payload.aspect_ratio = input.aspectRatio;
  if (input.numImages !== undefined) payload.num_images = input.numImages;
  if (input.duration !== undefined) payload.duration = input.duration;
  if (input.cfgScale !== undefined) payload.cfg_scale = input.cfgScale;
  if (input.strength !== undefined) payload.strength = input.strength;
  if (input.scale !== undefined) payload.scale = input.scale;
  if (input.upscaleFactor !== undefined) payload.upscale_factor = input.upscaleFactor;
  if (input.seed !== undefined) payload.seed = input.seed;
  if (input.width !== undefined) payload.width = input.width;
  if (input.height !== undefined) payload.height = input.height;

  // Parâmetros específicos de modelo
  if (modelId === "fal-ai/flux-pro") {
    payload.enable_safety_checker = input.enable_safety_checker ?? true;
  }

  return payload;
}

export function normalizeDuration(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  if (typeof value === "string") {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function extractAssetsFromFalResponse(response: Record<string, unknown>): TaskResult["assets"] {
  const assets: TaskResult["assets"] = [];

  // FAL retorna arrays/objetos diferentes por modalidade.
  const images = response.images as Array<{ url: string; width?: number; height?: number; content_type?: string }> | undefined;
  const image = response.image as { url: string; width?: number; height?: number; content_type?: string } | undefined;
  const video = response.video as { url: string; width?: number; height?: number; content_type?: string } | undefined;
  const audio = response.audio as { url: string; content_type?: string; duration?: number } | undefined;
  const files = response.files as Array<{ url: string; mime_type?: string; file_name?: string }> | undefined;

  if (images) {
    for (const img of images) {
      assets.push({
        url: img.url,
        mimeType: img.content_type ?? "image/png",
        width: img.width,
        height: img.height,
      });
    }
  }

  if (image) {
    assets.push({
      url: image.url,
      mimeType: image.content_type ?? "image/png",
      width: image.width,
      height: image.height,
    });
  }

  if (video) {
    assets.push({
      url: video.url,
      mimeType: video.content_type ?? "video/mp4",
      width: video.width,
      height: video.height,
    });
  }

  if (audio) {
    assets.push({
      url: audio.url,
      mimeType: audio.content_type ?? "audio/mpeg",
      durationSeconds: typeof audio.duration === "number" ? Math.round(audio.duration) : undefined,
    });
  }

  if (files) {
    for (const file of files) {
      assets.push({
        url: file.url,
        mimeType: file.mime_type ?? "application/octet-stream",
      });
    }
  }

  return assets;
}
