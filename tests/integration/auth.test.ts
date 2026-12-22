import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import type { DatabaseHandle } from "@/db/connection";
import { auditLogs, sessions, users } from "@/db/schema";
import { AppError } from "@/lib/errors";
import {
  authenticateUser,
  getSessionContext,
  registerUser,
  revokeSessionByToken,
  verifyEmail,
} from "@/modules/auth/service";
import { createTestDatabase } from "../helpers/db";

let handle: DatabaseHandle;

beforeAll(async () => {
  handle = await createTestDatabase();
});

afterAll(async () => {
  await handle.close();
});

const PASSWORD = "senha-forte-123";

async function register(email: string, organizationName?: string) {
  return registerUser(handle.db, {
    name: "Maria Silva",
    email,
    password: PASSWORD,
    ...(organizationName ? { organizationName } : {}),
  });
}

async function registerAndVerify(email: string, organizationName?: string) {
  const registered = await register(email, organizationName);
  await verifyEmail(handle.db, registered.verificationToken);
  return registered;
}

describe("integração — cadastro", () => {
  it("cria usuário, organização pessoal, membership owner e trilha de auditoria", async () => {
    const result = await register("cadastro@example.com", "Agência Sol");

    expect(result.user.email).toBe("cadastro@example.com");
    expect(result.user.emailVerifiedAt).toBeNull();
    expect(result.organization.name).toBe("Agência Sol");
    expect(result.organization.planKey).toBe("free");
    expect(result.organization.slug).toMatch(/^agencia-sol-[0-9a-f]{6}$/);
    expect(result.verificationToken.length).toBeGreaterThan(20);

    const context = await getSessionContext(handle.db, null);
    expect(context).toBeNull();

    const logs = await handle.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, "user.registered"), eq(auditLogs.entityId, result.organization.id)));
    expect(logs).toHaveLength(1);
  });

  it("não armazena a senha em texto puro", async () => {
    const result = await register("hash@example.com");
    const rows = await handle.db.select().from(users).where(eq(users.id, result.user.id)).limit(1);

    expect(rows[0]?.passwordHash).toBeDefined();
    expect(rows[0]?.passwordHash).not.toBe(PASSWORD);
    expect(rows[0]?.passwordHash.startsWith("scrypt$")).toBe(true);
  });

  it("normaliza o e-mail e impede cadastro duplicado (case-insensitive)", async () => {
    await register("Case@Example.com");
    await expect(register("case@example.COM")).rejects.toMatchObject({
      code: "EMAIL_IN_USE",
    });
  });
});

describe("integração — confirmação de e-mail", () => {
  it("bloqueia login antes da confirmação", async () => {
    await register("pendente@example.com");

    await expect(authenticateUser(handle.db, "pendente@example.com", PASSWORD)).rejects.toMatchObject({
      code: "EMAIL_NOT_VERIFIED",
    });
  });

  it("rejeita token inválido ou reutilizado", async () => {
    await expect(verifyEmail(handle.db, "token-inexistente-123")).rejects.toMatchObject({
      code: "INVALID_TOKEN",
    });

    const registered = await register("reuso@example.com");
    await verifyEmail(handle.db, registered.verificationToken);

    await expect(verifyEmail(handle.db, registered.verificationToken)).rejects.toBeInstanceOf(AppError);
  });
});

describe("integração — login e sessão", () => {
  it("cria sessão após confirmação e resolve o contexto do tenant", async () => {
    const registered = await registerAndVerify("sessao@example.com", "Studio Sessão");
    const login = await authenticateUser(handle.db, "sessao@example.com", PASSWORD, {
      ip: "127.0.0.1",
      userAgent: "vitest",
    });

    expect(login.token.length).toBeGreaterThan(20);

    const context = await getSessionContext(handle.db, login.token);
    expect(context).not.toBeNull();
    expect(context?.user.id).toBe(registered.user.id);
    expect(context?.organization.id).toBe(registered.organization.id);
    expect(context?.roleKey).toBe("owner");
    expect(context?.permissions).toContain("admin:access");
    expect(context?.permissions).toContain("task:create");
  });

  it("rejeita senha incorreta sem revelar se o e-mail existe", async () => {
    await registerAndVerify("senha@example.com");

    await expect(authenticateUser(handle.db, "senha@example.com", "senha-errada-999")).rejects.toMatchObject(
      { code: "INVALID_CREDENTIALS", message: "E-mail ou senha inválidos." },
    );
    await expect(authenticateUser(handle.db, "nao-existe@example.com", PASSWORD)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      message: "E-mail ou senha inválidos.",
    });
  });

  it("aceita login com e-mail em caixa diferente", async () => {
    await registerAndVerify("caixa@example.com");
    const login = await authenticateUser(handle.db, "CAIXA@Example.COM", PASSWORD);
    expect(login.user.email).toBe("caixa@example.com");
  });

  it("não resolve contexto para token inexistente", async () => {
    await expect(getSessionContext(handle.db, "token-que-nao-existe")).resolves.toBeNull();
  });

  it("invalida a sessão ao sair (revogação)", async () => {
    await registerAndVerify("logout@example.com");
    const login = await authenticateUser(handle.db, "logout@example.com", PASSWORD);

    await expect(revokeSessionByToken(handle.db, login.token)).resolves.toBe(true);
    await expect(getSessionContext(handle.db, login.token)).resolves.toBeNull();
    await expect(revokeSessionByToken(handle.db, login.token)).resolves.toBe(false);
  });

  it("não resolve contexto de sessão expirada", async () => {
    await registerAndVerify("expirada@example.com");
    const login = await authenticateUser(handle.db, "expirada@example.com", PASSWORD);

    await handle.db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.id, login.sessionId));

    await expect(getSessionContext(handle.db, login.token)).resolves.toBeNull();
  });
});
