import { describe, expect, it } from "vitest";
import { slugify, uniqueSlug } from "@/lib/slug";

describe("slug", () => {
  it("remove acentos, espaços e símbolos", () => {
    expect(slugify("Agência Sol & Lua")).toBe("agencia-sol-lua");
    expect(slugify("  João   da Silva  ")).toBe("joao-da-silva");
  });

  it("limita o tamanho", () => {
    expect(slugify("a".repeat(120)).length).toBeLessThanOrEqual(40);
  });

  it("usa fallback quando não sobra caractere válido", () => {
    expect(slugify("!!!")).toBe("");
    expect(uniqueSlug("!!!")).toMatch(/^workspace-[0-9a-f]{6}$/);
  });

  it("gera slugs únicos para o mesmo nome", () => {
    const a = uniqueSlug("Studio Orion");
    const b = uniqueSlug("Studio Orion");
    expect(a).not.toBe(b);
    expect(a.startsWith("studio-orion-")).toBe(true);
  });
});
