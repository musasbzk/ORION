import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "@/db/connection";
import { AppError } from "@/lib/errors";
import {
  authenticateUser,
  getSessionContext,
  registerUser,
  requestPasswordReset,
  resetPassword,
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

const OLD_PASSWORD = "senha-antiga-123";
const NEW_PASSWORD = "senha-nova-456";

async function registerVerified(email: string) {
  const registered = await registerUser(handle.db, {
    name: "João Pereira",
    email,
    password: OLD_PASSWORD,
  });
  await verifyEmail(handle.db, registered.verificationToken);
  return registered;
}

describe("integração — recuperação de senha", () => {
  it("não revela se o e-mail existe", async () => {
    await expect(requestPasswordReset(handle.db, "ninguem@example.com", null)).resolves.toBeNull();
  });

  it("emite token de uso único e redefine a senha", async () => {
    const registered = await registerVerified("recupera@example.com");
    const before = await authenticateUser(handle.db, "recupera@example.com", OLD_PASSWORD);

    const request = await requestPasswordReset(handle.db, "recupera@example.com", "127.0.0.1");
    expect(request).not.toBeNull();
    expect(request?.user.id).toBe(registered.user.id);

    await resetPassword(handle.db, request!.token, NEW_PASSWORD, "127.0.0.1");

    // Sessões anteriores são invalidadas.
    await expect(getSessionContext(handle.db, before.token)).resolves.toBeNull();

    // Senha antiga deixa de funcionar; a nova funciona.
    await expect(authenticateUser(handle.db, "recupera@example.com", OLD_PASSWORD)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    const after = await authenticateUser(handle.db, "recupera@example.com", NEW_PASSWORD);
    await expect(getSessionContext(handle.db, after.token)).resolves.not.toBeNull();
  });

  it("rejeita reutilização do mesmo token", async () => {
    await registerVerified("token-unico@example.com");
    const request = await requestPasswordReset(handle.db, "token-unico@example.com", null);
    await resetPassword(handle.db, request!.token, NEW_PASSWORD, null);

    await expect(resetPassword(handle.db, request!.token, "outra-senha-789", null)).rejects.toMatchObject({
      code: "INVALID_TOKEN",
    });
  });

  it("rejeita token desconhecido", async () => {
    await expect(resetPassword(handle.db, "token-inexistente-xyz", NEW_PASSWORD, null)).rejects.toBeInstanceOf(
      AppError,
    );
  });

  it("confirma o e-mail ao redefinir a senha (posse comprovada)", async () => {
    const registered = await registerUser(handle.db, {
      name: "Conta Pendente",
      email: "pendente-reset@example.com",
      password: OLD_PASSWORD,
    });

    const request = await requestPasswordReset(handle.db, "pendente-reset@example.com", null);
    const updated = await resetPassword(handle.db, request!.token, NEW_PASSWORD, null);

    expect(updated.emailVerifiedAt).not.toBeNull();
    await expect(
      authenticateUser(handle.db, "pendente-reset@example.com", NEW_PASSWORD),
    ).resolves.toMatchObject({ user: { id: registered.user.id } });
  });

  it("novo pedido invalida o token anterior", async () => {
    await registerVerified("dois-links@example.com");

    const first = await requestPasswordReset(handle.db, "dois-links@example.com", null);
    const second = await requestPasswordReset(handle.db, "dois-links@example.com", null);

    await expect(resetPassword(handle.db, first!.token, NEW_PASSWORD, null)).rejects.toMatchObject({
      code: "INVALID_TOKEN",
    });
    await expect(resetPassword(handle.db, second!.token, NEW_PASSWORD, null)).resolves.toBeDefined();
  });
});
