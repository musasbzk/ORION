/**
 * Studio Universal — adaptadores de prompt por modelo.
 *
 * Cada modelo tem parâmetros, limites e semântica de negative prompt
 * diferentes. Este arquivo é a única fonte de verdade para essa tradução,
 * e NUNCA assume que todos os modelos aceitam os mesmos campos.
 */

import type { TaskInput } from "@/modules/ai/providers";
import {
  blocksForMode,
  phrasesForBlock,
  type StudioMode,
} from "./blocks";

export type NegativeStrategy = "param" | "prompt" | "unsupported";

export interface StudioModelAdapter {
  provider: string;
  modelId: string;
  label: string;
  mode: StudioMode;
  taskType: "image_generate" | "video_generate";
  /** IDs de blocos aceitos por este modelo, em ordem de prompt. */
  supportedBlocks: string[];
  aspectRatios: string[];
  defaultAspectRatio: string;
  duration?: { min: number; max: number; default: number };
  negativeStrategy: NegativeStrategy;
  /** Aviso permanente exibido na UI (limitações conhecidas). */
  note: string;
  build(blocks: Record<string, unknown>): AdapterBuildResult;
}

export interface AdapterBuildResult {
  prompt: string;
  negativePrompt: string | null;
  params: TaskInput;
  warnings: string[];
  usedBlocks: string[];
  ignoredBlocks: string[];
  aspectRatio: string;
  duration: number | null;
}

export interface StudioUnavailableModel {
  provider: string;
  modelId: string;
  label: string;
  mode: StudioMode;
  /** Motivo objetivo — exibido na UI; nunca escondemos a limitação. */
  reason: string;
}

const ASPECT_IMAGE = ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9"];
const ASPECT_FLUX_PRO = ["1:1", "16:9", "9:16", "4:3", "3:4"];
const ASPECT_VEO = ["16:9", "9:16"];

function ratioValue(ratio: string): number {
  const [w, h] = ratio.split(":").map(Number);
  if (!w || !h) return 1;
  return w / h;
}

/**
 * Ajusta a proporção pedida para a mais próxima suportada.
 * Retorna `adjusted` para que a UI avise o usuário.
 */
export function clampAspectRatio(
  requested: string | undefined,
  supported: string[],
  fallback: string,
): { value: string; adjusted: boolean } {
  if (!requested) return { value: fallback, adjusted: false };
  if (supported.includes(requested)) return { value: requested, adjusted: false };

  const target = ratioValue(requested);
  let best = supported[0] ?? fallback;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const ratio of supported) {
    const distance = Math.abs(ratioValue(ratio) - target);
    if (distance < bestDistance) {
      best = ratio;
      bestDistance = distance;
    }
  }
  return { value: best, adjusted: true };
}

export function clampDuration(
  requested: unknown,
  range: { min: number; max: number; default: number },
): { value: number; adjusted: boolean } {
  if (requested === undefined || requested === null || requested === "") {
    return { value: range.default, adjusted: false };
  }
  const parsed = typeof requested === "number" ? requested : Number(requested);
  if (!Number.isFinite(parsed)) return { value: range.default, adjusted: true };
  const rounded = Math.round(parsed);
  if (rounded < range.min) return { value: range.min, adjusted: true };
  if (rounded > range.max) return { value: range.max, adjusted: true };
  return { value: rounded, adjusted: false };
}

function buildPrompt(
  mode: StudioMode,
  supported: string[],
  blocks: Record<string, unknown>,
): {
  prompt: string;
  negative: string[];
  used: string[];
  ignored: string[];
  warnings: string[];
} {
  const supportedSet = new Set(supported);
  const accepted = blocksForMode(mode).filter((b) => supportedSet.has(b.id));
  const positive: string[] = [];
  const negative: string[] = [];
  const used: string[] = [];
  const warnings: string[] = [];

  for (const block of accepted) {
    if (block.kind === "param") continue;
    const { phrases, unknown } = phrasesForBlock(block, blocks[block.id]);
    if (unknown.length > 0) {
      warnings.push(
        `Bloco "${block.label}" recebeu valor(es) desconhecido(s): ${unknown.join(", ")}. Ignorado(s).`,
      );
    }
    if (phrases.length === 0) continue;
    used.push(block.id);
    if (block.negative) negative.push(...phrases);
    else positive.push(...phrases);
  }

  const ignored = Object.keys(blocks).filter((id) => !supportedSet.has(id));

  const prompt = positive
    .map((p) => p.trim())
    .filter(Boolean)
    .join(", ");

  return { prompt, negative, used, ignored, warnings };
}

function finalizePrompt(prompt: string): string {
  if (!prompt) return "";
  return prompt.charAt(0).toUpperCase() + prompt.slice(1);
}

function makeImageAdapter(config: {
  modelId: string;
  label: string;
  aspectRatios: string[];
  defaultAspectRatio: string;
  note: string;
}): StudioModelAdapter {
  const mode: StudioMode = "image";
  const supportedBlocks = blocksForMode(mode).map((b) => b.id);

  return {
    provider: "fal",
    mode,
    taskType: "image_generate",
    supportedBlocks,
    negativeStrategy: "prompt",
    ...config,
    build(blocks) {
      const built = buildPrompt(mode, supportedBlocks, blocks);
      const aspect = clampAspectRatio(
        typeof blocks.aspect === "string" ? blocks.aspect : undefined,
        config.aspectRatios,
        config.defaultAspectRatio,
      );

      const warnings = [...built.warnings];
      if (aspect.adjusted) {
        warnings.push(
          `Proporção "${String(blocks.aspect)}" não é suportada por ${config.label}; ajustada para ${aspect.value}.`,
        );
      }

      let prompt = finalizePrompt(built.prompt);
      let negativePrompt: string | null = null;

      if (built.negative.length > 0) {
        negativePrompt = built.negative.join(", ");
        // O schema declarado deste modelo NÃO expõe negative_prompt.
        prompt = `${prompt}. Avoid: ${negativePrompt}.`;
        warnings.push(
          `${config.label} não possui negative prompt nativo; o bloco "Evitar" foi incorporado ao prompt.`,
        );
      }

      const params: TaskInput = { prompt, aspectRatio: aspect.value, numImages: 1 };
      return {
        prompt,
        negativePrompt,
        params,
        warnings,
        usedBlocks: built.used,
        ignoredBlocks: built.ignored,
        aspectRatio: aspect.value,
        duration: null,
      };
    },
  };
}

function makeVeoAdapter(): StudioModelAdapter {
  const mode: StudioMode = "video";
  const supportedBlocks = blocksForMode(mode).map((b) => b.id);
  const durationRange = { min: 5, max: 8, default: 5 };

  return {
    provider: "fal",
    modelId: "fal-ai/veo2",
    label: "Veo 2",
    mode,
    taskType: "video_generate",
    supportedBlocks,
    aspectRatios: ASPECT_VEO,
    defaultAspectRatio: "16:9",
    duration: durationRange,
    negativeStrategy: "prompt",
    note: "Vídeo de 5 a 8 segundos. A conta é cobrada por segundo de vídeo gerado.",
    build(blocks) {
      const built = buildPrompt(mode, supportedBlocks, blocks);
      const aspect = clampAspectRatio(
        typeof blocks.aspect === "string" ? blocks.aspect : undefined,
        ASPECT_VEO,
        "16:9",
      );
      const duration = clampDuration(blocks.duration, durationRange);

      const warnings = [...built.warnings];
      if (aspect.adjusted) {
        warnings.push(
          `Proporção "${String(blocks.aspect)}" não é suportada pelo Veo 2; ajustada para ${aspect.value}.`,
        );
      }
      if (duration.adjusted) {
        warnings.push(
          `Duração fora do intervalo do Veo 2 (${durationRange.min}–${durationRange.max}s); ajustada para ${duration.value}s.`,
        );
      }

      let prompt = finalizePrompt(built.prompt);
      let negativePrompt: string | null = null;
      if (built.negative.length > 0) {
        negativePrompt = built.negative.join(", ");
        prompt = `${prompt}. Avoid: ${negativePrompt}.`;
        warnings.push(
          "Veo 2 não possui negative prompt nativo; o bloco \"Evitar\" foi incorporado ao prompt.",
        );
      }

      const params: TaskInput = {
        prompt,
        aspectRatio: aspect.value,
        duration: duration.value,
      };

      return {
        prompt,
        negativePrompt,
        params,
        warnings,
        usedBlocks: built.used,
        ignoredBlocks: built.ignored,
        aspectRatio: aspect.value,
        duration: duration.value,
      };
    },
  };
}

export const STUDIO_ADAPTERS: readonly StudioModelAdapter[] = [
  makeImageAdapter({
    modelId: "fal-ai/flux-pro",
    label: "FLUX Pro",
    aspectRatios: ASPECT_FLUX_PRO,
    defaultAspectRatio: "1:1",
    note: "Modelo de imagem rápido. Não aceita proporção 21:9 — o valor é ajustado.",
  }),
  makeImageAdapter({
    modelId: "fal-ai/flux-pro/v1.1-ultra",
    label: "FLUX Pro Ultra",
    aspectRatios: ASPECT_IMAGE,
    defaultAspectRatio: "1:1",
    note: "Maior resolução e custo por imagem mais alto que o FLUX Pro.",
  }),
  makeVeoAdapter(),
];

/**
 * Modelos que existem no catálogo de IA mas NÃO são selecionáveis no
 * Studio Universal, com motivo explícito. Não simulamos suporte.
 */
export const STUDIO_UNAVAILABLE_MODELS: readonly StudioUnavailableModel[] = [
  {
    provider: "fal",
    modelId: "fal-ai/flux-lora",
    label: "FLUX LoRA",
    mode: "image",
    reason:
      "Exige uma URL de LoRA treinada; o Studio ainda não gerencia upload/treino de LoRA.",
  },
  {
    provider: "fal",
    modelId: "fal-ai/kling-video/v1.6/standard/motion-control",
    label: "Kling Motion Control",
    mode: "video",
    reason:
      "Exige vídeo de referência e imagem de personagem; não é um modelo texto→vídeo.",
  },
  {
    provider: "google",
    modelId: "imagen-3",
    label: "Imagen 3",
    mode: "image",
    reason:
      "O provedor Google existe no código, mas não está registrado no runtime (falta GOOGLE_API_KEY e registro no registry).",
  },
];

const ADAPTER_BY_KEY = new Map(
  STUDIO_ADAPTERS.map((a) => [`${a.provider}:${a.modelId}`, a]),
);

export function getStudioAdapter(
  provider: string,
  modelId: string,
): StudioModelAdapter | undefined {
  return ADAPTER_BY_KEY.get(`${provider}:${modelId}`);
}

export function adaptersForMode(mode: StudioMode): StudioModelAdapter[] {
  return STUDIO_ADAPTERS.filter((a) => a.mode === mode);
}
