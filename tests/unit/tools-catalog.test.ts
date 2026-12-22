import { describe, expect, it } from "vitest";
import {
  TOOL_DEFINITIONS,
  getToolDefinition,
  isToolId,
  isUploadField,
} from "@/modules/tools/catalog";
import { PHASE5_MODELS } from "@/modules/ai/phase5-models";

describe("catálogo de ferramentas (Fase 5)", () => {
  it("tem IDs e rotas únicas e consistentes", () => {
    const ids = TOOL_DEFINITIONS.map((tool) => tool.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const tool of TOOL_DEFINITIONS) {
      expect(tool.href).toBe(`/studio/tools/${tool.id}`);
      expect(tool.title.length).toBeGreaterThan(0);
      expect(tool.summary.length).toBeGreaterThan(0);
    }
  });

  it("expõe helpers coerentes", () => {
    expect(isToolId("motion")).toBe(true);
    expect(isToolId("inexistente")).toBe(false);
    expect(getToolDefinition("voice")?.taskType).toBe("audio_tts");
    expect(getToolDefinition("nao-existe")).toBeUndefined();
  });

  it("não repete chaves de campo dentro da mesma ferramenta", () => {
    for (const tool of TOOL_DEFINITIONS) {
      const keys = tool.fields.map((field) => field.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("ferramentas disponíveis apontam para um modelo do catálogo", () => {
    const catalogIds = new Set(PHASE5_MODELS.map((entry) => entry.spec.modelId));
    // Modelos base (Fase 3) que continuam atendendo ferramentas da Fase 5.
    catalogIds.add("fal-ai/upscaler");

    for (const tool of TOOL_DEFINITIONS.filter((item) => item.available)) {
      expect(tool.modelId.length).toBeGreaterThan(0);
      expect(catalogIds.has(tool.modelId)).toBe(true);
    }
  });

  it("preços declarados batem com o catálogo de modelos", () => {
    const costs = new Map(
      PHASE5_MODELS.flatMap((entry) =>
        entry.costs.map((cost) => [cost.modelId, cost] as const),
      ),
    );

    const motion = costs.get("fal-ai/kling-video/v1.6/standard/motion-control");
    expect(motion?.unit).toBe("per_second");
    expect(motion?.costCredits).toBe(12);

    const lipsync = costs.get("fal-ai/sync-lipsync");
    expect(lipsync?.unit).toBe("per_run");
    expect(lipsync?.costCredits).toBe(20);

    const tts = costs.get("fal-ai/playht/tts/v3");
    expect(tts?.unit).toBe("per_character");
    expect(tts?.costCredits).toBe(2);

    const videoUpscale = costs.get("fal-ai/topaz/upscale/video");
    expect(videoUpscale?.unit).toBe("per_second");
    expect(videoUpscale?.costCredits).toBe(8);
  });

  it("clonagem de voz fica explicitamente indisponível, sem campos falsos", () => {
    const clone = getToolDefinition("clone");
    expect(clone).toBeDefined();
    expect(clone?.available).toBe(false);
    expect(clone?.fields).toHaveLength(0);
    expect(clone?.unavailableReason).toMatch(/validado/i);
  });

  it("campos de upload usam apenas tipos suportados", () => {
    for (const tool of TOOL_DEFINITIONS) {
      for (const field of tool.fields) {
        if (isUploadField(field)) {
          expect(["image", "video", "audio"]).toContain(field.type);
          expect(field.maxSizeMb).toBeGreaterThan(0);
        }
      }
    }
  });
});
