import type { Capability } from "@/modules/ai/providers";

/**
 * Catálogo declarativo das ferramentas avançadas (Fase 5).
 * Regra: a UI apenas desenha campos; toda validação e cálculo de custo acontece
 * no servidor (`modules/tools/service.ts`).
 */

export type ToolId =
  | "motion"
  | "voice"
  | "lipsync"
  | "upscale-image"
  | "upscale-video"
  | "clone";

export type ToolFieldType =
  | "text"
  | "textarea"
  | "number"
  | "slider"
  | "select"
  | "image"
  | "video"
  | "audio"
  | "checkbox";

export interface ToolField {
  key: string;
  label: string;
  type: ToolFieldType;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: string | number | boolean;
  placeholder?: string;
  hint?: string;
  maxSizeMb?: number;
}

export interface ToolDefinition {
  id: ToolId;
  title: string;
  summary: string;
  icon: "video" | "mic" | "audio-lines" | "maximize" | "film" | "copy";
  href: string;
  taskType:
    | "image_generate"
    | "image_edit"
    | "image_upscale"
    | "video_upscale"
    | "video_generate"
    | "video_extend"
    | "audio_tts"
    | "audio_clone"
    | "lipsync"
    | "motion_transfer";
  provider: string;
  modelId: string;
  capability: Capability;
  fields: ToolField[];
  pricing: {
    unit: "per_second" | "per_1000_chars" | "per_run" | "per_image";
    creditsPerUnit: number;
    assumedDurationSeconds?: number;
    note: string;
  };
  maxDurationSeconds?: number;
  maxTextChars?: number;
  available: boolean;
  unavailableReason?: string;
}

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    id: "motion",
    title: "Motion Control",
    summary: "Aplique o movimento de um vídeo de referência a um personagem em imagem.",
    icon: "video",
    href: "/studio/tools/motion",
    taskType: "motion_transfer",
    provider: "fal",
    modelId: "fal-ai/kling-video/v1.6/standard/motion-control",
    capability: "motion-transfer",
    fields: [
      {
        key: "imageUrl",
        label: "Imagem do personagem",
        type: "image",
        required: true,
        maxSizeMb: 10,
        hint: "PNG, JPG ou WebP até 10 MB.",
      },
      {
        key: "videoUrl",
        label: "Vídeo de referência (movimento)",
        type: "video",
        required: true,
        maxSizeMb: 50,
        hint: "MP4 ou WebM até 50 MB. Duração máxima: 30 s.",
      },
      {
        key: "prompt",
        label: "Descrição (opcional)",
        type: "textarea",
        placeholder: "Ex.: personagem caminhando em um corredor iluminado",
        hint: "Ajuda a orientar a cena, mas o movimento vem do vídeo.",
      },
      {
        key: "keepOriginalSound",
        label: "Manter áudio original do vídeo",
        type: "checkbox",
        defaultValue: true,
      },
    ],
    pricing: {
      unit: "per_second",
      creditsPerUnit: 12,
      assumedDurationSeconds: 5,
      note: "Cobrança por segundo do vídeo de referência.",
    },
    maxDurationSeconds: 30,
    available: true,
  },
  {
    id: "voice",
    title: "Voz (TTS)",
    summary: "Narre textos em português, inglês ou espanhol com controle de velocidade.",
    icon: "mic",
    href: "/studio/tools/voice",
    taskType: "audio_tts",
    provider: "fal",
    modelId: "fal-ai/playht/tts/v3",
    capability: "tts",
    fields: [
      {
        key: "text",
        label: "Texto para narrar",
        type: "textarea",
        required: true,
        placeholder: "Cole aqui o roteiro da narração…",
        hint: "Até 5.000 caracteres por execução.",
      },
      {
        key: "voice",
        label: "ID da voz (opcional)",
        type: "text",
        placeholder: "Deixe vazio para usar a voz padrão do provedor",
        hint: "IDs são definidos pelo provedor. Não inventamos vozes.",
      },
      {
        key: "language",
        label: "Idioma",
        type: "select",
        defaultValue: "pt-BR",
        options: [
          { value: "pt-BR", label: "Português (Brasil)" },
          { value: "en-US", label: "Inglês (EUA)" },
          { value: "es-ES", label: "Espanhol (Espanha)" },
        ],
      },
      {
        key: "speed",
        label: "Velocidade",
        type: "slider",
        min: 0.5,
        max: 2,
        step: 0.1,
        defaultValue: 1,
      },
    ],
    pricing: {
      unit: "per_1000_chars",
      creditsPerUnit: 2,
      note: "2 créditos por 1.000 caracteres (mínimo de 2).",
    },
    maxTextChars: 5000,
    available: true,
  },
  {
    id: "lipsync",
    title: "Lip Sync",
    summary: "Sincronize a boca de um vídeo com uma faixa de áudio.",
    icon: "audio-lines",
    href: "/studio/tools/lipsync",
    taskType: "lipsync",
    provider: "fal",
    modelId: "fal-ai/sync-lipsync",
    capability: "lipsync",
    fields: [
      {
        key: "videoUrl",
        label: "Vídeo com o rosto",
        type: "video",
        required: true,
        maxSizeMb: 50,
        hint: "MP4 ou WebM até 50 MB. Duração máxima: 60 s.",
      },
      {
        key: "audioUrl",
        label: "Áudio da fala",
        type: "audio",
        required: true,
        maxSizeMb: 25,
        hint: "MP3, WAV, OGG ou M4A até 25 MB.",
      },
    ],
    pricing: {
      unit: "per_run",
      creditsPerUnit: 20,
      note: "20 créditos por execução (até 60 s).",
    },
    maxDurationSeconds: 60,
    available: true,
  },
  {
    id: "upscale-image",
    title: "Upscale de imagem",
    summary: "Aumente a resolução de uma imagem em 2× ou 4×.",
    icon: "maximize",
    href: "/studio/tools/upscale-image",
    taskType: "image_upscale",
    provider: "fal",
    modelId: "fal-ai/upscaler",
    capability: "upscale",
    fields: [
      {
        key: "imageUrl",
        label: "Imagem",
        type: "image",
        required: true,
        maxSizeMb: 10,
        hint: "PNG, JPG ou WebP até 10 MB.",
      },
      {
        key: "scale",
        label: "Fator de ampliação",
        type: "select",
        defaultValue: "2",
        options: [
          { value: "2", label: "2×" },
          { value: "4", label: "4×" },
        ],
      },
    ],
    pricing: {
      unit: "per_image",
      creditsPerUnit: 3,
      note: "3 créditos por imagem.",
    },
    available: true,
  },
  {
    id: "upscale-video",
    title: "Upscale de vídeo",
    summary: "Aumente a resolução de um vídeo de até 60 segundos.",
    icon: "film",
    href: "/studio/tools/upscale-video",
    taskType: "video_upscale",
    provider: "fal",
    modelId: "fal-ai/topaz/upscale/video",
    capability: "upscale",
    fields: [
      {
        key: "videoUrl",
        label: "Vídeo",
        type: "video",
        required: true,
        maxSizeMb: 50,
        hint: "MP4 ou WebM até 50 MB. Duração máxima: 60 s.",
      },
    ],
    pricing: {
      unit: "per_second",
      creditsPerUnit: 8,
      assumedDurationSeconds: 5,
      note: "8 créditos por segundo de vídeo.",
    },
    maxDurationSeconds: 60,
    available: true,
  },
  {
    id: "clone",
    title: "Clonagem de voz",
    summary: "Crie uma voz sintética a partir de uma amostra, com consentimento registrado.",
    icon: "copy",
    href: "/studio/tools/clone",
    taskType: "audio_clone",
    provider: "fal",
    modelId: "",
    capability: "clone",
    fields: [],
    pricing: {
      unit: "per_run",
      creditsPerUnit: 0,
      note: "Indisponível.",
    },
    available: false,
    unavailableReason:
      "Nenhum provedor de clonagem de voz foi validado neste ambiente. A ferramenta fica desativada em vez de simular um resultado.",
  },
];

export function isToolId(value: string): value is ToolId {
  return TOOL_DEFINITIONS.some((tool) => tool.id === value);
}

export function getToolDefinition(toolId: string): ToolDefinition | undefined {
  return TOOL_DEFINITIONS.find((tool) => tool.id === toolId);
}

export const UPLOAD_FIELD_KINDS = ["image", "video", "audio"] as const;
export type UploadFieldKind = (typeof UPLOAD_FIELD_KINDS)[number];

export function isUploadField(field: ToolField): field is ToolField & { type: UploadFieldKind } {
  return (UPLOAD_FIELD_KINDS as readonly string[]).includes(field.type);
}
