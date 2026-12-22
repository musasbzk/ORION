import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { EDITOR_MAX_OPERATIONS, validateOperations } from "@/modules/tools/editor";

function expectAppError(fn: () => unknown, code = "VALIDATION_ERROR") {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(code);
    return;
  }
  throw new Error("Esperava que a validação falhasse.");
}

describe("validação da cadeia de operações do editor", () => {
  it("aceita as operações determinísticas suportadas", () => {
    const result = validateOperations([
      { type: "crop", params: { x: 0, y: 0, width: 0.5, height: 0.5 } },
      { type: "rotate", params: { degrees: 90 } },
      { type: "flip", params: { axis: "horizontal" } },
      { type: "resize", params: { width: 1024, height: 768 } },
      { type: "adjust", params: { brightness: 1.2, contrast: 0.9, saturation: 1.1, blur: 2 } },
    ]);

    expect(result).toHaveLength(5);
    for (const operation of result) {
      expect(operation.id.length).toBeGreaterThan(0);
      expect(typeof operation.createdAt).toBe("string");
    }
  });

  it("preserva id e createdAt enviados pelo cliente", () => {
    const [operation] = validateOperations([
      {
        id: "op-1",
        type: "rotate",
        params: { degrees: -90 },
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    expect(operation?.id).toBe("op-1");
    expect(operation?.createdAt).toBe("2026-01-01T00:00:00.000Z");
  });

  it("rejeita tipo desconhecido", () => {
    expectAppError(() => validateOperations([{ type: "magic", params: {} }]));
  });

  it("rejeita crop fora dos limites ou vazio", () => {
    expectAppError(() => validateOperations([{ type: "crop", params: { x: -0.1, y: 0, width: 0.5, height: 0.5 } }]));
    expectAppError(() => validateOperations([{ type: "crop", params: { x: 0.6, y: 0, width: 0.5, height: 0.5 } }]));
    expectAppError(() => validateOperations([{ type: "crop", params: { x: 0, y: 0, width: 0, height: 0.5 } }]));
    expectAppError(() => validateOperations([{ type: "crop", params: { x: 0, y: 0, width: "0.5", height: 0.5 } }]));
  });

  it("rejeita rotações não suportadas", () => {
    expectAppError(() => validateOperations([{ type: "rotate", params: { degrees: 45 } }]));
  });

  it("rejeita eixo de espelhamento inválido", () => {
    expectAppError(() => validateOperations([{ type: "flip", params: { axis: "diagonal" } }]));
  });

  it("rejeita redimensionamento fora dos limites", () => {
    expectAppError(() => validateOperations([{ type: "resize", params: { width: 10, height: 100 } }]));
    expectAppError(() => validateOperations([{ type: "resize", params: { width: 100, height: 9000 } }]));
    expectAppError(() => validateOperations([{ type: "resize", params: { width: 100.5, height: 100 } }]));
  });

  it("rejeita ajustes fora das faixas", () => {
    expectAppError(() => validateOperations([{ type: "adjust", params: { brightness: 9 } }]));
    expectAppError(() => validateOperations([{ type: "adjust", params: { grayscale: 2 } }]));
  });

  it("rejeita upscale sem tarefa de origem", () => {
    expectAppError(() => validateOperations([{ type: "upscale", params: { factor: 2 } }]));
    expectAppError(() => validateOperations([{ type: "upscale", params: { factor: 3, taskId: "t" } }]));
  });

  it("rejeita payload que não é array e excesso de operações", () => {
    expectAppError(() => validateOperations({ type: "rotate" }));
    expectAppError(() =>
      validateOperations(
        Array.from({ length: EDITOR_MAX_OPERATIONS + 1 }, () => ({
          type: "rotate",
          params: { degrees: 90 },
        })),
      ),
    );
  });
});
