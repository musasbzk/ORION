import { describe, expect, it } from "vitest";
import {
  STUDIO_BLOCKS,
  STUDIO_BLOCK_IDS,
  blocksForMode,
  phrasesForBlock,
  sanitizeBlocks,
} from "@/modules/studio/blocks";
import {
  STUDIO_ADAPTERS,
  STUDIO_UNAVAILABLE_MODELS,
  clampAspectRatio,
  clampDuration,
  getStudioAdapter,
} from "@/modules/studio/adapters";

const fluxPro = getStudioAdapter("fal", "fal-ai/flux-pro")!;
const fluxUltra = getStudioAdapter("fal", "fal-ai/flux-pro/v1.1-ultra")!;
const veo2 = getStudioAdapter("fal", "fal-ai/veo2")!;

describe("catálogo de blocos do Studio", () => {
  it("declara exatamente 15 blocos com ids únicos e ordenados", () => {
    expect(STUDIO_BLOCKS).toHaveLength(15);
    expect(new Set(STUDIO_BLOCK_IDS).size).toBe(15);

    const orders = STUDIO_BLOCKS.map((block) => block.order);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
  });

  it("expõe o bloco de duração apenas no modo vídeo", () => {
    const duration = STUDIO_BLOCKS.find((block) => block.id === "duration");
    expect(duration?.modes).toEqual(["video"]);
    expect(blocksForMode("image").some((block) => block.id === "duration")).toBe(false);
  });

  it("mantém textura apenas em imagem e todos os blocos em vídeo", () => {
    const texture = STUDIO_BLOCKS.find((block) => block.id === "texture");
    expect(texture?.modes).toEqual(["image"]);
    // vídeo não tem textura: 14 blocos (15 - texture)
    expect(blocksForMode("video").map((b) => b.id)).not.toContain("texture");
    expect(blocksForMode("video")).toHaveLength(14);
  });

  it("traduz opções conhecidas e reporta valores desconhecidos", () => {
    const style = STUDIO_BLOCKS.find((block) => block.id === "style")!;
    const known = phrasesForBlock(style, "cinematic");
    expect(known.phrases).toEqual(["cinematic film still"]);
    expect(known.unknown).toEqual([]);

    const unknown = phrasesForBlock(style, "vaporwave-inventado");
    expect(unknown.phrases).toEqual([]);
    expect(unknown.unknown).toEqual(["vaporwave-inventado"]);
  });

  it("respeita o limite de seleção múltipla", () => {
    const texture = STUDIO_BLOCKS.find((block) => block.id === "texture")!;
    const result = phrasesForBlock(texture, [
      "grain",
      "sharp",
      "bokeh",
      "haze",
      "repetido",
    ]);
    expect(result.phrases).toHaveLength(3);
    expect(result.unknown).toEqual(["repetido"]);
  });

  it("limpa blocos desconhecidos e vazios antes de persistir", () => {
    const sanitized = sanitizeBlocks("image", {
      subject: "  botânica  ",
      texture: ["grain"],
      avoid: "",
      duration: "8",
      hack: "drop-me",
    });

    expect(sanitized).toEqual({ subject: "  botânica  ", texture: ["grain"] });
  });
});

describe("adaptadores por modelo", () => {
  it("só declara modelos registrados no runtime", () => {
    expect(STUDIO_ADAPTERS.map((adapter) => adapter.modelId).sort()).toEqual([
      "fal-ai/flux-pro",
      "fal-ai/flux-pro/v1.1-ultra",
      "fal-ai/veo2",
    ]);
  });

  it("ajusta a proporção para a mais próxima suportada", () => {
    expect(clampAspectRatio("21:9", fluxPro.aspectRatios, "1:1")).toEqual({
      value: "16:9",
      adjusted: true,
    });
    expect(clampAspectRatio("21:9", fluxUltra.aspectRatios, "1:1")).toEqual({
      value: "21:9",
      adjusted: false,
    });
    expect(clampAspectRatio("4:3", veo2.aspectRatios, "16:9")).toEqual({
      value: "16:9",
      adjusted: true,
    });
  });

  it("limita a duração do vídeo ao intervalo do modelo", () => {
    const range = { min: 5, max: 8, default: 5 };
    expect(clampDuration(12, range)).toEqual({ value: 8, adjusted: true });
    expect(clampDuration(2, range)).toEqual({ value: 5, adjusted: true });
    expect(clampDuration("7", range)).toEqual({ value: 7, adjusted: false });
    expect(clampDuration(undefined, range)).toEqual({ value: 5, adjusted: false });
  });

  it("monta prompt e parâmetros do FLUX Pro com proporção ajustada", () => {
    const result = fluxPro.build({
      subject: "retrato de uma botânica",
      style: "cinematic",
      lighting: "golden",
      aspect: "21:9",
    });

    expect(result.prompt).toBe(
      "Retrato de uma botânica, cinematic film still, warm golden hour light",
    );
    expect(result.params.aspectRatio).toBe("16:9");
    expect(result.duration).toBeNull();
    expect(result.warnings.some((warning) => warning.includes("21:9"))).toBe(true);
  });

  it("incorpora 'Evitar' ao prompt quando o modelo não tem negative prompt nativo", () => {
    const result = fluxUltra.build({ subject: "farol", avoid: "texto, marca d'água" });

    expect(result.negativePrompt).toBe("texto, marca d'água");
    expect(result.prompt).toBe("Farol. Avoid: texto, marca d'água.");
    expect(result.warnings.some((warning) => warning.includes("negative prompt"))).toBe(true);
  });

  it("ignora blocos que não pertencem ao modo do modelo", () => {
    const result = fluxPro.build({ subject: "cidade", duration: "8" });
    expect(result.ignoredBlocks).toContain("duration");
    expect(result.params.duration).toBeUndefined();
  });

  it("monta vídeo do Veo 2 com duração e proporção normalizadas", () => {
    const result = veo2.build({
      subject: "onda quebrando",
      camera: "push",
      aspect: "9:16",
      duration: "12",
    });

    expect(result.prompt).toBe("Onda quebrando, slow push-in");
    expect(result.params.aspectRatio).toBe("9:16");
    expect(result.params.duration).toBe(8);
    expect(result.duration).toBe(8);
    expect(result.warnings.some((warning) => warning.includes("Duração"))).toBe(true);
  });

  it("declara motivos explícitos para os modelos fora do Studio", () => {
    const ids = STUDIO_UNAVAILABLE_MODELS.map((model) => model.modelId);
    expect(ids).toContain("fal-ai/flux-lora");
    expect(ids).toContain("fal-ai/kling-video/v1.6/standard/motion-control");
    expect(ids).toContain("imagen-3");

    for (const model of STUDIO_UNAVAILABLE_MODELS) {
      expect(model.reason.length).toBeGreaterThan(20);
    }
  });

  it("não resolve adaptador para modelo não registrado", () => {
    expect(getStudioAdapter("google", "imagen-3")).toBeUndefined();
    expect(getStudioAdapter("fal", "fal-ai/upscaler")).toBeUndefined();
  });
});
