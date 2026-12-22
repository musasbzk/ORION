import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "@/db/connection";
import { assets } from "@/db/schema";
import { AppError } from "@/lib/errors";
import { newId } from "@/lib/ids";
import { getCreditBalance } from "@/modules/billing/credits";
import { registerUser, verifyEmail } from "@/modules/auth/service";
import {
  createEditorSession,
  deleteEditorSession,
  getEditorSession,
  listEditorSessions,
  updateEditorSession,
} from "@/modules/tools/editor";
import { estimateTool, runTool } from "@/modules/tools/service";
import { createTestDatabase } from "../helpers/db";

let handle: DatabaseHandle;

beforeAll(async () => {
  handle = await createTestDatabase();
});

afterAll(async () => {
  await handle.close();
});

const PASSWORD = "senha-ferramentas-123";

async function createAccount(email: string, name: string, organizationName: string) {
  const registered = await registerUser(handle.db, {
    name,
    email,
    password: PASSWORD,
    organizationName,
  });
  await verifyEmail(handle.db, registered.verificationToken);
  return registered;
}

async function createImageAsset(organizationId: string, userId: string) {
  const id = newId();
  await handle.db.insert(assets).values({
    id,
    organizationId,
    userId,
    kind: "image",
    origin: "upload",
    mimeType: "image/png",
    url: `/api/files/${organizationId}/image/20260101/${id}.png`,
    storagePath: `${organizationId}/image/20260101/${id}.png`,
    fileSizeBytes: 1024,
    width: 512,
    height: 512,
  });
  return id;
}

async function createVideoAsset(organizationId: string, userId: string, durationSeconds = 4) {
  const id = newId();
  await handle.db.insert(assets).values({
    id,
    organizationId,
    userId,
    kind: "video",
    origin: "upload",
    mimeType: "video/mp4",
    url: `/api/files/${organizationId}/video/20260101/${id}.mp4`,
    storagePath: `${organizationId}/video/20260101/${id}.mp4`,
    fileSizeBytes: 5 * 1024 * 1024,
    durationSeconds,
  });
  return id;
}

describe("integração — ferramentas avançadas", () => {
  it("estima o custo sem exigir upload", async () => {
    const account = await createAccount("tools-estimate@example.com", "Estimativa", "Org Estimativa");

    const result = await estimateTool(
      handle.db,
      { organizationId: account.organization.id, userId: account.user.id, ip: null },
      "upscale-image",
      { scale: "2" },
    );

    expect(result.estimatedCredits).toBe(3);
    expect(result.pricing.unit).toBe("per_image");
  });

  it("cria tarefa de TTS e debita os créditos estimados", async () => {
    const account = await createAccount("tools-tts@example.com", "Narração", "Org TTS");
    const context = {
      organizationId: account.organization.id,
      userId: account.user.id,
      ip: null,
    };

    const before = await getCreditBalance(handle.db, account.organization.id);
    expect(before.balance).toBe(40); // bônus de boas-vindas

    const { task, estimatedCredits } = await runTool(handle.db, context, "voice", {
      text: "Uma narração curta para testar a ferramenta de voz.",
      language: "pt-BR",
      speed: 1.1,
    });

    expect(task.type).toBe("audio_tts");
    expect(task.provider).toBe("fal");
    expect(task.model).toBe("fal-ai/playht/tts/v3");
    expect(task.status).toBe("pending");
    expect(estimatedCredits).toBe(2);

    const after = await getCreditBalance(handle.db, account.organization.id);
    expect(after.balance).toBe(before.balance - estimatedCredits);
  });

  it("valida uploads obrigatórios e limites de duração", async () => {
    const account = await createAccount("tools-motion@example.com", "Motion", "Org Motion");
    const context = {
      organizationId: account.organization.id,
      userId: account.user.id,
      ip: null,
    };

    // Sem uploads obrigatórios
    await expect(runTool(handle.db, context, "motion", {})).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });

    // Vídeo acima do limite da ferramenta (30s)
    const imageId = await createImageAsset(account.organization.id, account.user.id);
    const longVideoId = await createVideoAsset(account.organization.id, account.user.id, 45);

    await expect(
      runTool(handle.db, context, "motion", { imageUrl: imageId, videoUrl: longVideoId }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    // Upload válido cria a tarefa com a duração do vídeo (custo por segundo)
    const videoId = await createVideoAsset(account.organization.id, account.user.id, 3);
    const { task, estimatedCredits } = await runTool(handle.db, context, "motion", {
      imageUrl: imageId,
      videoUrl: videoId,
      keepOriginalSound: true,
    });

    expect(task.type).toBe("motion_transfer");
    expect((task.inputParams as Record<string, unknown>).duration).toBe(3);
    expect(estimatedCredits).toBe(12 * 3);
  });

  it("não aceita ativos de outra organização", async () => {
    const accountA = await createAccount("tools-org-a@example.com", "Org A", "Tools Org A");
    const accountB = await createAccount("tools-org-b@example.com", "Org B", "Tools Org B");

    const foreignImage = await createImageAsset(accountB.organization.id, accountB.user.id);
    const foreignVideo = await createVideoAsset(accountB.organization.id, accountB.user.id);

    await expect(
      runTool(
        handle.db,
        { organizationId: accountA.organization.id, userId: accountA.user.id, ip: null },
        "motion",
        { imageUrl: foreignImage, videoUrl: foreignVideo },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("bloqueia ferramenta indisponível em vez de simular resultado", async () => {
    const account = await createAccount("tools-clone@example.com", "Clone", "Org Clone");

    await expect(
      runTool(
        handle.db,
        { organizationId: account.organization.id, userId: account.user.id, ip: null },
        "clone",
        {},
      ),
    ).rejects.toBeInstanceOf(AppError);
  });
});

describe("integração — sessões do editor", () => {
  it("cria, atualiza e remove (soft delete) uma sessão com validação da cadeia", async () => {
    const account = await createAccount("editor-session@example.com", "Editor", "Org Editor");
    const context = {
      organizationId: account.organization.id,
      userId: account.user.id,
      ip: null,
    };
    const sourceAssetId = await createImageAsset(account.organization.id, account.user.id);

    const created = await createEditorSession(handle.db, context, {
      name: "Teste",
      sourceAssetId,
    });
    expect(created.currentAssetId).toBe(sourceAssetId);
    expect(created.operations).toEqual([]);

    const updated = await updateEditorSession(handle.db, context, created.id, {
      operations: [
        { type: "rotate", params: { degrees: 90 } },
        { type: "crop", params: { x: 0, y: 0, width: 0.5, height: 0.5 } },
        { type: "adjust", params: { brightness: 1.2, contrast: 1 } },
      ],
    });
    expect(updated.operations).toHaveLength(3);

    const loaded = await getEditorSession(handle.db, account.organization.id, created.id);
    expect(loaded.sourceAsset?.id).toBe(sourceAssetId);
    expect(loaded.operations.map((operation) => operation.type)).toEqual([
      "rotate",
      "crop",
      "adjust",
    ]);

    const list = await listEditorSessions(handle.db, account.organization.id);
    expect(list.total).toBe(1);

    // Operação inválida é rejeitada e não altera a sessão
    await expect(
      updateEditorSession(handle.db, context, created.id, {
        operations: [{ type: "resize", params: { width: 5, height: 5 } }],
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    await deleteEditorSession(handle.db, context, created.id);
    await expect(
      getEditorSession(handle.db, account.organization.id, created.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const afterDelete = await listEditorSessions(handle.db, account.organization.id);
    expect(afterDelete.total).toBe(0);
  });

  it("recusa sessão apontando para ativo de outro tenant", async () => {
    const accountA = await createAccount("editor-tenant-a@example.com", "Tenant A", "Editor A");
    const accountB = await createAccount("editor-tenant-b@example.com", "Tenant B", "Editor B");
    const foreignAsset = await createImageAsset(accountB.organization.id, accountB.user.id);

    await expect(
      createEditorSession(
        handle.db,
        { organizationId: accountA.organization.id, userId: accountA.user.id, ip: null },
        { sourceAssetId: foreignAsset },
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
