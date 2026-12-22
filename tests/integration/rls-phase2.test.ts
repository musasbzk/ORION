import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createTestDatabase } from "../helpers/db";

let handle: Awaited<ReturnType<typeof createTestDatabase>>;

beforeAll(async () => {
  handle = await createTestDatabase();
});

afterAll(async () => {
  await handle.close();
});

/**
 * Catálogo de RLS (Fase 10 — endurecimento).
 *
 * Verifica que as migrations aplicam policies estritas (fail-closed) em todas as
 * tabelas de tenant. O comportamento em runtime (com um papel não-owner) é
 * exercitado em `rls-strict.test.ts`, que executa `SET ROLE orion_app`.
 */
const TENANT_TABLES = [
  "audit_logs",
  "usage_counters",
  "credit_ledger",
  "credit_wallets",
  "subscriptions",
  "invoices",
  "payment_transactions",
  "invitations",
  "organizations_billing",
  "ai_tasks",
  "assets",
  "characters",
  "editor_sessions",
  "studio_templates",
  "workflows",
  "workflow_executions",
  "workflow_node_logs",
  "workflow_templates",
  "products",
  "campaigns",
  "ad_templates",
  "mined_products",
  "commercial_assets",
  "memberships",
  "organizations",
  "generation_results",
  "character_references",
  "consistency_scores",
  "character_variations",
  "lgpd_requests",
];

const POLICY_SUFFIXES = ["select", "insert", "update", "delete"];

type PolicyRow = {
  tablename: string;
  policyname: string;
  qual: string | null;
  with_check: string | null;
};

type TableRow = { tablename: string; rowsecurity: boolean; forcerowsecurity: boolean };

describe("RLS — policies estritas aplicadas pelas migrations", () => {
  it("cria as policies de tenant com nomes padronizados", async () => {
    const result = await handle.db.execute(
      sql`select tablename, policyname from pg_policies where schemaname = 'public'`,
    );
    const rows = (result as unknown as { rows: PolicyRow[] }).rows;
    const byTable = new Map<string, Set<string>>();
    for (const row of rows) {
      if (!byTable.has(row.tablename)) byTable.set(row.tablename, new Set());
      byTable.get(row.tablename)!.add(row.policyname);
    }

    for (const table of TENANT_TABLES) {
      const actual = byTable.get(table);
      expect(actual, `tabela ${table} sem policies`).toBeDefined();
      for (const suffix of POLICY_SUFFIXES) {
        const name = `${table}_tenant_${suffix}`;
        expect(actual?.has(name), `policy ${name} ausente em ${table}`).toBe(true);
      }
    }
  });

  it("habilita RLS e FORCE ROW LEVEL SECURITY nas tabelas de tenant", async () => {
    const result = await handle.db.execute(
      sql`select c.relname as tablename, c.relrowsecurity as rowsecurity, c.relforcerowsecurity as forcerowsecurity
          from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind = 'r'`,
    );
    const rows = (result as unknown as { rows: TableRow[] }).rows;
    const byTable = new Map(rows.map((row) => [row.tablename, row]));

    for (const table of TENANT_TABLES) {
      const row = byTable.get(table);
      expect(row?.rowsecurity, `RLS desabilitada em ${table}`).toBe(true);
      expect(row?.forcerowsecurity, `FORCE RLS desabilitada em ${table}`).toBe(true);
    }
  });

  it("não mantém o fail-open antigo (COALESCE ... = '') em nenhuma policy", async () => {
    const result = await handle.db.execute(
      sql`select tablename, policyname, qual, with_check from pg_policies where schemaname = 'public'`,
    );
    const rows = (result as unknown as { rows: PolicyRow[] }).rows;
    const failOpen = rows.filter(
      (row) =>
        (row.qual ?? "").toLowerCase().includes("coalesce(current_setting") ||
        (row.with_check ?? "").toLowerCase().includes("coalesce(current_setting"),
    );
    expect(failOpen.map((row) => `${row.tablename}.${row.policyname}`)).toEqual([]);
  });

  it("mantém webhook_events como deny-all (RLS sem policies)", async () => {
    const policies = await handle.db.execute(
      sql`select count(*)::int as total from pg_policies where schemaname = 'public' and tablename = 'webhook_events'`,
    );
    const policyRows = (policies as unknown as { rows: Array<{ total: number }> }).rows;
    expect(policyRows[0]?.total).toBe(0);

    const table = await handle.db.execute(
      sql`select c.relname as tablename, c.relrowsecurity as rowsecurity, c.relforcerowsecurity as forcerowsecurity
          from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind = 'r' and c.relname = 'webhook_events'`,
    );
    const tableRows = (table as unknown as { rows: TableRow[] }).rows;
    expect(tableRows[0]?.rowsecurity).toBe(true);
    expect(tableRows[0]?.forcerowsecurity).toBe(true);
  });

  it("cria o papel de runtime orion_app sem BYPASSRLS", async () => {
    const result = await handle.db.execute(
      sql`select rolname, rolbypassrls, rolsuper from pg_roles where rolname = 'orion_app'`,
    );
    const rows = (result as unknown as { rows: Array<{ rolname: string; rolbypassrls: boolean; rolsuper: boolean }> }).rows;
    expect(rows[0]?.rolbypassrls).toBe(false);
    expect(rows[0]?.rolsuper).toBe(false);
  });
});
