import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import type { DatabaseHandle } from "@/db/connection";
import { assets, creditLedger } from "@/db/schema";
import { registerUser, verifyEmail } from "@/modules/auth/service";
import { getCreditBalance } from "@/modules/billing/credits";
import { completeAITask, createAITask } from "@/modules/ai/service";
import { createTestDatabase } from "../helpers/db";
import { readLocalUpload } from "@/lib/storage";

let handle: DatabaseHandle;

beforeAll(async () => {
  handle = await createTestDatabase();
});

afterAll(async () => {
  await handle.close();
});

describe("créditos de tarefas de IA", () => {
  it("devolve a reserva quando o provedor recusa uma geração", async () => {
    const account = await registerUser(handle.db, {
      name: "Teste Estorno",
      email: "ai-refund@example.com",
      password: "senha-segura-123",
      organizationName: "Org Estorno",
    });
    await verifyEmail(handle.db, account.verificationToken);

    const before = await getCreditBalance(handle.db, account.organization.id);
    const { task, estimatedCredits } = await createAITask(handle.db, {
      organizationId: account.organization.id,
      userId: account.user.id,
      type: "image_generate",
      provider: "fal",
      model: "fal-ai/flux-pro/v1.1-ultra",
      inputParams: { prompt: "Uma paisagem" },
    });
    expect((await getCreditBalance(handle.db, account.organization.id)).balance)
      .toBe(before.balance - estimatedCredits);

    const failure = { status: "failed" as const, error: { code: "QUOTA" as const, message: "Sem saldo no provedor" } };
    await completeAITask(handle.db, task.id, failure);
    await completeAITask(handle.db, task.id, failure);

    expect((await getCreditBalance(handle.db, account.organization.id)).balance).toBe(before.balance);
    const refunds = await handle.db.select().from(creditLedger)
      .where(eq(creditLedger.idempotencyKey, `ai_task_refund:${task.id}`));
    expect(refunds).toHaveLength(1);
    expect(refunds[0]?.amount).toBe(estimatedCredits);
  });

  it("salva o resultado base64 como arquivo ligado ao ativo", async () => {
    const uploadDir = await mkdtemp(join(tmpdir(), "orion-ai-asset-"));
    vi.stubEnv("UPLOAD_DIR", uploadDir);
    try {
      const account = await registerUser(handle.db, {
        name: "Teste Imagem", email: "ai-image@example.com", password: "senha-segura-123", organizationName: "Org Imagem",
      });
      await verifyEmail(handle.db, account.verificationToken);
      const { task } = await createAITask(handle.db, {
        organizationId: account.organization.id, userId: account.user.id,
        type: "image_generate", provider: "fal", model: "fal-ai/flux-pro/v1.1-ultra",
        inputParams: { prompt: "Uma paisagem" },
      });
      const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/eZkAAAAASUVORK5CYII=";
      await completeAITask(handle.db, task.id, { status: "succeeded", result: { assets: [{ url: `data:image/png;base64,${png}`, mimeType: "image/png" }] } });
      const rows = await handle.db.select().from(assets).where(eq(assets.taskId, task.id));
      expect(rows).toHaveLength(1);
      expect(rows[0]?.url).toMatch(/^\/api\/files\//);
      expect(rows[0]?.storagePath).toBeTruthy();
      expect(await readLocalUpload(rows[0]!.storagePath!)).toEqual(Buffer.from(png, "base64"));
    } finally {
      vi.unstubAllEnvs();
      await rm(uploadDir, { recursive: true, force: true });
    }
  });
});
