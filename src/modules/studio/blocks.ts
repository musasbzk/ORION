/**
 * Studio Universal — catálogo dos 15 blocos de configuração.
 *
 * Regras de honestidade do módulo:
 * - Cada bloco declara em quais modos (imagem/vídeo) ele existe.
 * - Blocos de parâmetro (`aspect`, `duration`) NÃO entram no texto do prompt;
 *   são validados/normalizados pelo adaptador de cada modelo.
 * - O texto em inglês (`phrase`) é o que vai para o prompt final, porque os
 *   modelos atuais respondem melhor a inglês. Os rótulos da UI continuam em PT-BR.
 * - Nenhum bloco é "decorativo": todos alimentam preview, parâmetros ou ambos.
 */

export type StudioMode = "image" | "video";

export type StudioBlockKind =
  | "text" // campo livre
  | "choice" // seleção única com frase pronta
  | "multi" // seleção múltipla com frases prontas
  | "param"; // valor estrutural (aspect ratio, duração)

export interface StudioBlockOption {
  value: string;
  label: string;
  /** Trecho em inglês inserido no prompt. */
  phrase: string;
}

export interface StudioBlock {
  id: string;
  order: number;
  label: string;
  description: string;
  kind: StudioBlockKind;
  /** Modos em que o bloco aparece. */
  modes: StudioMode[];
  /** Se true, compõe o negative prompt em vez do prompt positivo. */
  negative?: boolean;
  options?: StudioBlockOption[];
  placeholder?: string;
  maxLength?: number;
  /** Apenas para kind = "multi". */
  maxSelections?: number;
  /** Apenas para kind = "param". */
  min?: number;
  max?: number;
  /**
   * Valores permitidos pelo catálogo (para params). O adaptador do modelo
   * faz o clamp final e informa quando houve ajuste.
   */
  values?: string[];
  defaultValue?: string;
}

const ASPECT_VALUES = ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9"];

export const STUDIO_BLOCKS: readonly StudioBlock[] = [
  {
    id: "subject",
    order: 10,
    label: "Assunto",
    description: "O elemento central da cena. Seja específico.",
    kind: "text",
    modes: ["image", "video"],
    placeholder: "Ex.: retrato de uma botânica idosa em estufa de vidro",
    maxLength: 300,
  },
  {
    id: "action",
    order: 20,
    label: "Ação",
    description: "O que está acontecendo na cena.",
    kind: "text",
    modes: ["image", "video"],
    placeholder: "Ex.: examinando uma folha contra a luz",
    maxLength: 200,
  },
  {
    id: "setting",
    order: 30,
    label: "Cenário",
    description: "Onde e quando a cena acontece.",
    kind: "choice",
    modes: ["image", "video"],
    options: [
      { value: "studio", label: "Estúdio", phrase: "inside a professional photo studio" },
      { value: "urban", label: "Urbano", phrase: "on a busy city street at dusk" },
      { value: "nature", label: "Natureza", phrase: "in a misty temperate forest" },
      { value: "interior", label: "Interior", phrase: "inside a warm lived-in interior" },
      { value: "coast", label: "Costa", phrase: "on a rocky coastline at golden hour" },
      { value: "desert", label: "Deserto", phrase: "in a vast open desert" },
      { value: "space", label: "Espacial", phrase: "in low orbit above a planet" },
      { value: "abstract", label: "Abstrato", phrase: "in a non-representational abstract space" },
    ],
  },
  {
    id: "style",
    order: 40,
    label: "Estilo",
    description: "Linguagem visual dominante.",
    kind: "choice",
    modes: ["image", "video"],
    options: [
      { value: "photoreal", label: "Fotorrealista", phrase: "photorealistic" },
      { value: "cinematic", label: "Cinematográfico", phrase: "cinematic film still" },
      { value: "editorial", label: "Editorial", phrase: "high-end editorial photography" },
      { value: "documentary", label: "Documental", phrase: "documentary photography" },
      { value: "illustration", label: "Ilustração", phrase: "detailed digital illustration" },
      { value: "anime", label: "Anime", phrase: "modern anime key visual" },
      { value: "3d", label: "3D", phrase: "stylized 3D render" },
      { value: "analog", label: "Analógico", phrase: "shot on analog film" },
    ],
  },
  {
    id: "lighting",
    order: 50,
    label: "Iluminação",
    description: "Direção e qualidade da luz.",
    kind: "choice",
    modes: ["image", "video"],
    options: [
      { value: "soft", label: "Suave", phrase: "soft diffused lighting" },
      { value: "golden", label: "Golden hour", phrase: "warm golden hour light" },
      { value: "blue", label: "Hora azul", phrase: "cool blue hour light" },
      { value: "rim", label: "Contraluz", phrase: "strong rim lighting" },
      { value: "neon", label: "Neon", phrase: "neon practical lighting" },
      { value: "candle", label: "Velas", phrase: "flickering candlelight" },
      { value: "overcast", label: "Nublado", phrase: "flat overcast daylight" },
      { value: "highkey", label: "High key", phrase: "bright high-key lighting" },
    ],
  },
  {
    id: "camera",
    order: 60,
    label: "Câmera",
    description: "Corpo e movimento de câmera.",
    kind: "choice",
    modes: ["image", "video"],
    options: [
      { value: "static", label: "Estática", phrase: "static camera" },
      { value: "push", label: "Push-in", phrase: "slow push-in" },
      { value: "pull", label: "Pull-out", phrase: "slow pull-out" },
      { value: "pan", label: "Panorâmica", phrase: "smooth lateral pan" },
      { value: "handheld", label: "Na mão", phrase: "subtle handheld camera" },
      { value: "orbit", label: "Órbita", phrase: "orbiting camera move" },
      { value: "drone", label: "Drone", phrase: "aerial drone shot" },
    ],
  },
  {
    id: "lens",
    order: 70,
    label: "Lente",
    description: "Distância focal e profundidade de campo.",
    kind: "choice",
    modes: ["image", "video"],
    options: [
      { value: "24mm", label: "24 mm", phrase: "24mm wide-angle lens" },
      { value: "35mm", label: "35 mm", phrase: "35mm lens" },
      { value: "50mm", label: "50 mm", phrase: "50mm lens" },
      { value: "85mm", label: "85 mm", phrase: "85mm portrait lens" },
      { value: "135mm", label: "135 mm", phrase: "135mm telephoto lens" },
      { value: "macro", label: "Macro", phrase: "macro lens" },
      { value: "tilt", label: "Tilt-shift", phrase: "tilt-shift lens" },
    ],
  },
  {
    id: "composition",
    order: 80,
    label: "Composição",
    description: "Enquadramento e distribuição na imagem.",
    kind: "choice",
    modes: ["image", "video"],
    options: [
      { value: "closeup", label: "Close-up", phrase: "tight close-up framing" },
      { value: "medium", label: "Plano médio", phrase: "medium shot framing" },
      { value: "wide", label: "Plano aberto", phrase: "wide establishing shot" },
      { value: "rule_of_thirds", label: "Regra dos terços", phrase: "rule-of-thirds composition" },
      { value: "centered", label: "Centralizado", phrase: "centered symmetrical composition" },
      { value: "negative_space", label: "Espaço negativo", phrase: "generous negative space" },
      { value: "overhead", label: "Vista superior", phrase: "overhead top-down composition" },
    ],
  },
  {
    id: "palette",
    order: 90,
    label: "Paleta",
    description: "Direção de cor dominante.",
    kind: "choice",
    modes: ["image", "video"],
    options: [
      { value: "warm", label: "Quente", phrase: "warm amber and terracotta palette" },
      { value: "cool", label: "Fria", phrase: "cool teal and slate palette" },
      { value: "mono", label: "Monocromática", phrase: "monochrome palette" },
      { value: "pastel", label: "Pastel", phrase: "muted pastel palette" },
      { value: "vivid", label: "Vívida", phrase: "vivid saturated palette" },
      { value: "earthy", label: "Terrosa", phrase: "earthy desaturated palette" },
      { value: "neon", label: "Neon", phrase: "high-contrast neon palette" },
    ],
  },
  {
    id: "mood",
    order: 100,
    label: "Atmosfera",
    description: "Emoção que a cena deve transmitir.",
    kind: "choice",
    modes: ["image", "video"],
    options: [
      { value: "serene", label: "Serena", phrase: "serene and contemplative mood" },
      { value: "tense", label: "Tensa", phrase: "tense and uneasy mood" },
      { value: "joyful", label: "Alegre", phrase: "joyful and playful mood" },
      { value: "melancholic", label: "Melancólica", phrase: "melancholic and quiet mood" },
      { value: "epic", label: "Épica", phrase: "epic and monumental mood" },
      { value: "intimate", label: "Íntima", phrase: "intimate and warm mood" },
      { value: "eerie", label: "Sombria", phrase: "eerie and unsettling mood" },
    ],
  },
  {
    id: "details",
    order: 110,
    label: "Detalhes",
    description: "Elementos extras específicos da cena.",
    kind: "text",
    modes: ["image", "video"],
    placeholder: "Ex.: gotas de água na vidraça, partículas de poeira no ar",
    maxLength: 240,
  },
  {
    id: "texture",
    order: 120,
    label: "Textura",
    description: "Acabamento e granulação da imagem.",
    kind: "multi",
    modes: ["image"],
    maxSelections: 3,
    options: [
      { value: "grain", label: "Granulação", phrase: "fine film grain" },
      { value: "soft_focus", label: "Foco suave", phrase: "soft focus" },
      { value: "sharp", label: "Nítida", phrase: "crisp micro-detail" },
      { value: "haze", label: "Névoa", phrase: "atmospheric haze" },
      { value: "bokeh", label: "Bokeh", phrase: "creamy bokeh" },
      { value: "gloss", label: "Brilho", phrase: "glossy highlights" },
    ],
  },
  {
    id: "avoid",
    order: 130,
    label: "Evitar",
    description:
      "O que não deve aparecer. Se o modelo não aceita negative prompt, o adaptador avisa como o texto foi tratado.",
    kind: "text",
    modes: ["image", "video"],
    negative: true,
    placeholder: "Ex.: texto, marca d'água, membros extras",
    maxLength: 200,
  },
  {
    id: "aspect",
    order: 140,
    label: "Proporção",
    description: "Formato final. O adaptador aplica o valor mais próximo suportado.",
    kind: "param",
    modes: ["image", "video"],
    values: ASPECT_VALUES,
    defaultValue: "16:9",
  },
  {
    id: "duration",
    order: 150,
    label: "Duração",
    description: "Duração do vídeo em segundos (somente vídeo).",
    kind: "param",
    modes: ["video"],
    min: 5,
    max: 8,
    defaultValue: "5",
  },
];

export const STUDIO_BLOCK_IDS = STUDIO_BLOCKS.map((b) => b.id);

const BLOCK_BY_ID = new Map(STUDIO_BLOCKS.map((b) => [b.id, b]));

export function getStudioBlock(id: string): StudioBlock | undefined {
  return BLOCK_BY_ID.get(id);
}

/** Blocos visíveis em um modo, já em ordem de prompt. */
export function blocksForMode(mode: StudioMode): StudioBlock[] {
  return STUDIO_BLOCKS.filter((b) => b.modes.includes(mode)).sort((a, b) => a.order - b.order);
}

/** Blocos que compõem texto de prompt (positivo ou negativo). */
export function promptBlocks(mode: StudioMode): StudioBlock[] {
  return blocksForMode(mode).filter((b) => b.kind !== "param");
}

export function paramBlocks(mode: StudioMode): StudioBlock[] {
  return blocksForMode(mode).filter((b) => b.kind === "param");
}

/**
 * Normaliza o valor bruto de um bloco para uma lista de frases em inglês.
 * Valores desconhecidos são descartados (e reportados pelo chamador via
 * `unknown`), nunca silenciosamente inventados.
 */
export function phrasesForBlock(
  block: StudioBlock,
  raw: unknown,
): { phrases: string[]; unknown: string[] } {
  const unknown: string[] = [];

  if (block.kind === "text") {
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text) return { phrases: [], unknown };
    // Texto livre entra como está; o limite evita prompts gigantes.
    const clipped = text.slice(0, block.maxLength ?? 300);
    return { phrases: [clipped], unknown };
  }

  if (block.kind === "choice") {
    if (typeof raw !== "string" || !raw) return { phrases: [], unknown };
    const option = block.options?.find((o) => o.value === raw);
    if (!option) {
      unknown.push(raw);
      return { phrases: [], unknown };
    }
    return { phrases: [option.phrase], unknown };
  }

  if (block.kind === "multi") {
    if (!Array.isArray(raw)) return { phrases: [], unknown };
    const limit = block.maxSelections ?? block.options?.length ?? 0;
    const seen = new Set<string>();
    const phrases: string[] = [];
    for (const item of raw) {
      if (typeof item !== "string" || seen.has(item)) continue;
      const option = block.options?.find((o) => o.value === item);
      if (!option) {
        unknown.push(item);
        continue;
      }
      seen.add(item);
      if (phrases.length < limit) phrases.push(option.phrase);
    }
    return { phrases, unknown };
  }

  return { phrases: [], unknown };
}

/** Remove chaves/valores vazios e garante que só blocos válidos do modo sobrem. */
export function sanitizeBlocks(mode: StudioMode, input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const allowed = new Set(blocksForMode(mode).map((b) => b.id));
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!allowed.has(key)) continue;
    if (value === null || value === undefined) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    out[key] = value;
  }
  return out;
}
