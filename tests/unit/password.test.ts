import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/modules/auth/password";

describe("password hashing (scrypt)", () => {
  it("gera hash no formato versionado e verifica a senha correta", async () => {
    const hash = await hashPassword("senha-forte-123");
    const parts = hash.split("$");

    expect(parts[0]).toBe("scrypt");
    expect(parts).toHaveLength(6);
    expect(Number(parts[1])).toBeGreaterThanOrEqual(16384);
    await expect(verifyPassword("senha-forte-123", hash)).resolves.toBe(true);
  });

  it("rejeita senha incorreta", async () => {
    const hash = await hashPassword("senha-forte-123");
    await expect(verifyPassword("senha-forte-124", hash)).resolves.toBe(false);
  });

  it("usa salt diferente a cada hash", async () => {
    const a = await hashPassword("mesma-senha-123");
    const b = await hashPassword("mesma-senha-123");
    expect(a).not.toBe(b);
    await expect(verifyPassword("mesma-senha-123", a)).resolves.toBe(true);
    await expect(verifyPassword("mesma-senha-123", b)).resolves.toBe(true);
  });

  it("rejeita hash malformado sem lançar exceção", async () => {
    await expect(verifyPassword("qualquer", "texto-invalido")).resolves.toBe(false);
    await expect(verifyPassword("qualquer", "scrypt$1$2$3")).resolves.toBe(false);
    await expect(verifyPassword("qualquer", "")).resolves.toBe(false);
  });

  it("normaliza unicode antes de derivar (NFC e NFD geram o mesmo hash verificável)", async () => {
    const composed = "se\u0301nha-com-acento-1"; // NFD
    const precomposed = "s\u00e9nha-com-acento-1"; // NFC
    const hash = await hashPassword(composed);
    await expect(verifyPassword(precomposed, hash)).resolves.toBe(true);
  });
});
