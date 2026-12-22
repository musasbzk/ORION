import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/connection";
import type { DatabaseHandle } from "@/db/connection";
import {
  aiTasks,
  assets,
  characterReferences,
  characters,
  generationResults,
  lgpdRequests,
  memberships,
  organizations,
  products,
  users,
  webhookEvents,
} from "@/db/schema";
import { newId } from "@/lib/ids";
import { createTestDatabase } from "../helpers/db";

let handle: DatabaseHandle;

const orgA = newId();
const orgB = newId();
const userA = newId();
const userB = newId();
const charA = newId();
const charB = newId();
const assetA = newId();
const assetB = newId();
const taskA = newId();
const taskB = newId();
const productA = newId();
const productB = newId();
const lgpdReqA = newId();
const lgpdReqB = newId();

/**
 * Prova de que as policies estritas realmente valem em runtime.
 *
 * O PGlite conecta como superusuário (RLS dormente). Aqui trocamos para o papel
 * `orion_app` (NOLOGIN, NOBYPASSRLS), que é o papel previsto para produção.
 * Assim o teste falha se alguém reintroduzir fail-open.
 */
async function withContext<T>(
  context: { organizationId?: string; userId?: string },
  fn: (tx: Database) => Promise<T>,
): Promise<T> {
  return handle.db.transaction(async (tx) => {
    if (context.organizationId) {
      await tx.execute(sql`select set_config('app.org_id', ${context.organizationId}, true)`);
    }
    if (context.userId) {
      await tx.execute(sql`select set_config('app.user_id', ${context.userId}, true)`);
    }
    return fn(tx as unknown as Database);
  });
}

beforeAll(async () => {
  handle = await createTestDatabase();

  // Dados de dois tenants, gravados como superusuário (antes do SET ROLE).
  await handle.db.insert(organizations).values([
    { id: orgA, name: "Org A", slug: `org-a-${orgA.slice(0, 8)}` },
    { id: orgB, name: "Org B", slug: `org-b-${orgB.slice(0, 8)}` },
  ]);

  await handle.db.insert(users).values([
    {
      id: userA,
      email: "a@rls.test",
      emailNormalized: "a@rls.test",
      name: "User A",
      passwordHash: "hash",
    },
    {
      id: userB,
      email: "b@rls.test",
      emailNormalized: "b@rls.test",
      name: "User B",
      passwordHash: "hash",
    },
  ]);

  await handle.db.insert(memberships).values([
    { id: newId(), organizationId: orgA, userId: userA, roleKey: "owner" },
    { id: newId(), organizationId: orgB, userId: userB, roleKey: "owner" },
  ]);

  await handle.db.insert(characters).values([
    { id: charA, organizationId: orgA, userId: userA, name: "Char A" },
    { id: charB, organizationId: orgB, userId: userB, name: "Char B" },
  ]);

  await handle.db.insert(assets).values([
    {
      id: assetA,
      organizationId: orgA,
      userId: userA,
      kind: "image",
      mimeType: "image/png",
      url: "https://example.test/a.png",
    },
    {
      id: assetB,
      organizationId: orgB,
      userId: userB,
      kind: "image",
      mimeType: "image/png",
      url: "https://example.test/b.png",
    },
  ]);

  await handle.db.insert(aiTasks).values([
    {
      id: taskA,
      organizationId: orgA,
      userId: userA,
      type: "image_generate",
      provider: "fal",
      model: "test-model",
    },
    {
      id: taskB,
      organizationId: orgB,
      userId: userB,
      type: "image_generate",
      provider: "fal",
      model: "test-model",
    },
  ]);

  await handle.db.insert(characterReferences).values([
    { id: newId(), characterId: charA, assetId: assetA, type: "primary" },
    { id: newId(), characterId: charB, assetId: assetB, type: "primary" },
  ]);

  await handle.db.insert(generationResults).values([
    { id: newId(), taskId: taskA, url: "https://example.test/ra.png", mimeType: "image/png" },
    { id: newId(), taskId: taskB, url: "https://example.test/rb.png", mimeType: "image/png" },
  ]);

  await handle.db.insert(products).values([
    { id: productA, organizationId: orgA, userId: userA, name: "Product A" },
    { id: productB, organizationId: orgB, userId: userB, name: "Product B" },
  ]);

  await handle.db.insert(lgpdRequests).values([
    { id: lgpdReqA, organizationId: orgA, userId: userA, type: "export", status: "pending" },
    { id: lgpdReqB, organizationId: orgB, userId: userB, type: "deletion", status: "pending" },
  ]);

  await handle.db.execute(sql`set role orion_app`);
});

afterAll(async () => {
  await handle.db.execute(sql`reset role`);
  await handle.close();
});

describe("RLS estrita — runtime como orion_app", () => {
  it("não retorna nenhuma linha de tenant quando o contexto está ausente", async () => {
    const rows = await withContext({}, async (tx) => {
      return {
        organizations: await tx.select().from(organizations),
        characters: await tx.select().from(characters),
        assets: await tx.select().from(assets),
        products: await tx.select().from(products),
        references: await tx.select().from(characterReferences),
        results: await tx.select().from(generationResults),
      };
    });

    expect(rows.organizations).toHaveLength(0);
    expect(rows.characters).toHaveLength(0);
    expect(rows.assets).toHaveLength(0);
    expect(rows.products).toHaveLength(0);
    expect(rows.references).toHaveLength(0);
    expect(rows.results).toHaveLength(0);
  });

  it("isola leituras por organização", async () => {
    const rows = await withContext({ organizationId: orgA }, async (tx) => ({
      organizations: await tx.select().from(organizations),
      characters: await tx.select().from(characters),
      products: await tx.select().from(products),
    }));

    expect(rows.organizations.map((row) => row.id)).toEqual([orgA]);
    expect(rows.characters.map((row) => row.id)).toEqual([charA]);
    expect(rows.products.map((row) => row.id)).toEqual([productA]);
  });

  it("permite leitura de memberships pelo próprio usuário (contexto de login)", async () => {
    const rows = await withContext({ userId: userA }, async (tx) =>
      tx.select().from(memberships),
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.organizationId).toBe(orgA);
    expect(rows[0]?.userId).toBe(userA);
  });

  it("permite ler a organização via vínculo do usuário", async () => {
    const rows = await withContext({ userId: userB }, async (tx) =>
      tx.select().from(organizations),
    );

    expect(rows.map((row) => row.id)).toEqual([orgB]);
  });

  it("bloqueia INSERT em outra organização", async () => {
    await expect(
      withContext({ organizationId: orgA }, async (tx) => {
        await tx.insert(products).values({
          id: newId(),
          organizationId: orgB,
          userId: userB,
          name: "Intruso",
        });
      }),
    ).rejects.toThrow();
  });

  it("permite INSERT na própria organização", async () => {
    const inserted = await withContext({ organizationId: orgA }, async (tx) => {
      const id = newId();
      await tx.insert(products).values({
        id,
        organizationId: orgA,
        userId: userA,
        name: "Produto legítimo",
      });
      return tx.select().from(products).where(eq(products.id, id));
    });

    expect(inserted).toHaveLength(1);
  });

  it("bloqueia UPDATE e DELETE de linhas de outra organização", async () => {
    const updated = await withContext({ organizationId: orgA }, async (tx) =>
      tx
        .update(products)
        .set({ name: "sequestrado" })
        .where(eq(products.id, productB))
        .returning({ id: products.id }),
    );
    expect(updated).toHaveLength(0);

    const deleted = await withContext({ organizationId: orgA }, async (tx) =>
      tx.delete(products).where(eq(products.id, productB)).returning({ id: products.id }),
    );
    expect(deleted).toHaveLength(0);
  });

  it("aplica isolamento nas tabelas filhas via EXISTS no pai", async () => {
    const rows = await withContext({ organizationId: orgA }, async (tx) => ({
      references: await tx.select().from(characterReferences),
      results: await tx.select().from(generationResults),
    }));

    expect(rows.references).toHaveLength(1);
    expect(rows.references[0]?.characterId).toBe(charA);
    expect(rows.results).toHaveLength(1);
    expect(rows.results[0]?.taskId).toBe(taskA);
  });

  it("aplica isolamento em lgpd_requests", async () => {
    const rows = await withContext({ organizationId: orgA }, async (tx) =>
      tx.select().from(lgpdRequests),
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe(lgpdReqA);
    expect(rows[0]?.type).toBe("export");
  });

  it("nega acesso a webhook_events (deny-all)", async () => {
    const rows = await withContext({ organizationId: orgA }, async (tx) =>
      tx.select().from(webhookEvents),
    );
    expect(rows).toHaveLength(0);

    await expect(
      withContext({ organizationId: orgA }, async (tx) => {
        await tx.insert(webhookEvents).values({
          id: newId(),
          provider: "stripe",
          eventId: "evt_rls_test",
          eventType: "test",
          payload: {},
        });
      }),
    ).rejects.toThrow();
  });
});
