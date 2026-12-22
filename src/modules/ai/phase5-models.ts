import type { AIModelSpec, ProviderCostSpec } from "./providers";

/**
 * Catálogo da Fase 5 (ferramentas avançadas), fonte única para:
 *  - adapter FAL (`fal.ts`)
 *  - seed do banco (`db/seed.ts`)
 *  - catálogo de ferramentas (`modules/tools/catalog.ts`)
 *
 * HONESTIDADE: os caminhos de endpoint abaixo vêm do catálogo público do FAL e
 * NÃO foram executados contra a API real (não há chave configurada neste
 * ambiente). Cada modelo carrega uma `verificationNote` que a UI exibe; ela deve
 * ser removida somente depois de um teste real documentado.
 */

export interface Phase5ModelDefinition {
  spec: AIModelSpec;
  verificationNote: string;
  /** Custos de referência em créditos (preços internos, ajustáveis). */
  costs: ProviderCostSpec[];
  /** Duração assumida quando o insumo não informa duração (estimativa conservadora). */
  assumedDurationSeconds?: number;
}

export const PHASE5_MODELS: Phase5ModelDefinition[] = [
  {
    spec: {
      provider: "fal",
      modelId: "fal-ai/kling-video/v1.6/standard/motion-control",
      name: "Kling 1.6 Motion Control",
      type: "motion_transfer",
      capabilities: ["motion-transfer", "image-to-video"],
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "Descrição opcional da cena" },
          image_url: { type: "string", format: "uri", description: "Imagem do personagem" },
          video_url: { type: "string", format: "uri", description: "Vídeo com o movimento de referência" },
          keep_original_sound: { type: "boolean", default: true },
          aspect_ratio: { type: "string", enum: ["16:9", "9:16", "1:1"] },
        },
        required: ["image_url", "video_url"],
      },
      maxResolution: "1280x720",
      maxDurationSeconds: 30,
      supportedAspectRatios: ["16:9", "9:16", "1:1"],
    },
    verificationNote:
      "Endpoint do catálogo FAL. Parâmetros (image_url, video_url, keep_original_sound) precisam ser confirmados na documentação oficial antes do uso comercial.",
    costs: [
      {
        provider: "fal",
        modelId: "fal-ai/kling-video/v1.6/standard/motion-control",
        operation: "motion_transfer",
        unit: "per_second",
        costCredits: 12,
      },
    ],
    assumedDurationSeconds: 5,
  },
  {
    spec: {
      provider: "fal",
      modelId: "fal-ai/sync-lipsync",
      name: "Sync Lipsync",
      type: "lipsync",
      capabilities: ["lipsync"],
      inputSchema: {
        type: "object",
        properties: {
          video_url: { type: "string", format: "uri", description: "Vídeo com o rosto" },
          audio_url: { type: "string", format: "uri", description: "Áudio da fala" },
        },
        required: ["video_url", "audio_url"],
      },
      maxResolution: "1920x1080",
      maxDurationSeconds: 60,
      supportedAspectRatios: [],
    },
    verificationNote:
      "Endpoint do catálogo FAL. Confirmar nomes dos campos e limites de duração do áudio/vídeo na documentação oficial.",
    costs: [
      {
        provider: "fal",
        modelId: "fal-ai/sync-lipsync",
        operation: "lipsync",
        unit: "per_run",
        costCredits: 20,
      },
    ],
  },
  {
    spec: {
      provider: "fal",
      modelId: "fal-ai/playht/tts/v3",
      name: "PlayHT TTS v3",
      type: "audio_tts",
      capabilities: ["tts"],
      inputSchema: {
        type: "object",
        properties: {
          text: { type: "string", description: "Texto a ser narrado" },
          voice: { type: "string", description: "ID da voz no provedor (opcional)" },
          language: { type: "string", enum: ["pt-BR", "en-US", "es-ES"] },
          speed: { type: "number", minimum: 0.5, maximum: 2, default: 1 },
        },
        required: ["text"],
      },
      maxResolution: undefined,
      supportedAspectRatios: [],
    },
    verificationNote:
      "Endpoint do catálogo FAL. O ID de voz é definido pelo provedor; não inventamos vozes — o campo é livre e pode ficar vazio para usar o padrão.",
    costs: [
      {
        provider: "fal",
        modelId: "fal-ai/playht/tts/v3",
        operation: "audio_tts",
        unit: "per_character",
        costCredits: 2, // 2 créditos por 1.000 caracteres (ver estimateCost)
      },
    ],
  },
  {
    spec: {
      provider: "fal",
      modelId: "fal-ai/flux-pro/v1/fill",
      name: "FLUX Pro Fill (inpainting)",
      type: "image_edit",
      capabilities: ["image-to-image"],
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          image_url: { type: "string", format: "uri" },
          mask_url: { type: "string", format: "uri" },
          num_images: { type: "integer", minimum: 1, maximum: 4, default: 1 },
          aspect_ratio: { type: "string", enum: ["1:1", "16:9", "9:16", "4:3", "3:4"] },
        },
        required: ["prompt", "image_url", "mask_url"],
      },
      maxResolution: "2048x2048",
      supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"],
    },
    verificationNote:
      "Endpoint do catálogo FAL. Máscara deve ser PNG em preto e branco; confirmar o formato aceito antes do uso comercial.",
    costs: [
      {
        provider: "fal",
        modelId: "fal-ai/flux-pro/v1/fill",
        operation: "image_edit",
        unit: "per_image",
        costCredits: 8,
      },
    ],
  },
  {
    spec: {
      provider: "fal",
      modelId: "fal-ai/topaz/upscale/video",
      name: "Topaz Video Upscale",
      type: "video_upscale",
      capabilities: ["upscale"],
      inputSchema: {
        type: "object",
        properties: {
          video_url: { type: "string", format: "uri" },
          upscale_factor: { type: "integer", enum: [2, 4], default: 2 },
        },
        required: ["video_url"],
      },
      maxResolution: "3840x2160",
      maxDurationSeconds: 60,
      supportedAspectRatios: [],
    },
    verificationNote:
      "Endpoint do catálogo FAL. Confirmar limite de duração e formato de saída antes do uso comercial.",
    costs: [
      {
        provider: "fal",
        modelId: "fal-ai/topaz/upscale/video",
        operation: "video_upscale",
        unit: "per_second",
        costCredits: 8,
      },
    ],
    assumedDurationSeconds: 5,
  },
];

export const PHASE5_MODEL_SPECS: AIModelSpec[] = PHASE5_MODELS.map((entry) => entry.spec);

export function findPhase5Model(modelId: string): Phase5ModelDefinition | undefined {
  return PHASE5_MODELS.find((entry) => entry.spec.modelId === modelId);
}

/** Evita duplicar o mesmo modelo no adapter FAL. */
export function mergePhase5Models(existing: AIModelSpec[]): AIModelSpec[] {
  const known = new Set(existing.map((model) => model.modelId));
  return [...existing, ...PHASE5_MODEL_SPECS.filter((model) => !known.has(model.modelId))];
}
