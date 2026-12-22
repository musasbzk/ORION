import { describe, expect, it } from "vitest";
import {
  emailSchema,
  loginSchema,
  passwordSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/modules/auth/validation";

describe("validação de entrada", () => {
  it("aceita e-mail válido e normaliza espaços nas pontas", () => {
    expect(emailSchema.parse("  user@example.com ")).toBe("user@example.com");
  });

  it("rejeita e-mails inválidos", () => {
    for (const value of ["", "sem-arroba", "a@b", "a b@c.com", "x".repeat(250) + "@a.com"]) {
      expect(emailSchema.safeParse(value).success).toBe(false);
    }
  });

  it("exige senha com 10+ caracteres, letras e números", () => {
    expect(passwordSchema.safeParse("curta1").success).toBe(false);
    expect(passwordSchema.safeParse("somentenumeros").success).toBe(false);
    expect(passwordSchema.safeParse("1234567890").success).toBe(false);
    expect(passwordSchema.safeParse("senhaforte123").success).toBe(true);
  });

  it("cadastro exige nome e organização opcional", () => {
    const ok = registerSchema.parse({
      name: "Maria Silva",
      email: "maria@example.com",
      password: "senhaforte123",
    });
    expect(ok.organizationName).toBeUndefined();

    const withOrg = registerSchema.parse({
      name: "Maria Silva",
      email: "maria@example.com",
      password: "senhaforte123",
      organizationName: "Agência Sol",
    });
    expect(withOrg.organizationName).toBe("Agência Sol");
  });

  it("cadastro rejeita nome curto e organização vazia", () => {
    expect(
      registerSchema.safeParse({ name: "M", email: "a@b.com", password: "senhaforte123" }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({
        name: "Maria",
        email: "a@b.com",
        password: "senhaforte123",
        organizationName: "",
      }).success,
    ).toBe(false);
  });

  it("login exige senha não vazia mas não aplica política de força", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.com", password: "1" }).success).toBe(true);
  });

  it("reset exige token com tamanho mínimo", () => {
    expect(resetPasswordSchema.safeParse({ token: "abc", password: "senhaforte123" }).success).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ token: "token-valido-123456", password: "senhaforte123" })
        .success,
    ).toBe(true);
  });
});
