-- REPARO: `0003_rls_phase2.sql` é um placeholder (`SELECT 1;`) que nunca aplicou
-- as policies da Fase 2 — elas só existiam dentro de um teste. Esta migration
-- aplica as policies reais, de forma idempotente.
--
-- Semântica "fail-open" documentada: sem `app.org_id` na transação a policy não
-- restringe (módulos de billing ainda não chamam `withContext`). Com contexto, o
-- isolamento é estrito. A remoção do fail-open está na Fase 9.
--
-- Tabelas globais (`plans`, `webhook_events`) ficam fora: são escritas pelo seed e
-- por rotas de webhook sem sessão. Aplicar RLS nelas hoje seria segurança de fachada.

ALTER TABLE "credit_ledger" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "credit_ledger_select" ON "credit_ledger";--> statement-breakpoint
CREATE POLICY "credit_ledger_select" ON "credit_ledger" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "credit_ledger_insert" ON "credit_ledger";--> statement-breakpoint
CREATE POLICY "credit_ledger_insert" ON "credit_ledger" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint

ALTER TABLE "credit_wallets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "credit_wallets_all" ON "credit_wallets";--> statement-breakpoint
CREATE POLICY "credit_wallets_all" ON "credit_wallets" FOR ALL USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint

ALTER TABLE "subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "subscriptions_write" ON "subscriptions";--> statement-breakpoint
CREATE POLICY "subscriptions_write" ON "subscriptions" FOR ALL USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint

ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "invoices_write" ON "invoices";--> statement-breakpoint
CREATE POLICY "invoices_write" ON "invoices" FOR ALL USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint

ALTER TABLE "payment_transactions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "payment_transactions_write" ON "payment_transactions";--> statement-breakpoint
CREATE POLICY "payment_transactions_write" ON "payment_transactions" FOR ALL USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint

ALTER TABLE "invitations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "invitations_write" ON "invitations";--> statement-breakpoint
CREATE POLICY "invitations_write" ON "invitations" FOR ALL USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint

ALTER TABLE "organizations_billing" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "organizations_billing_write" ON "organizations_billing";--> statement-breakpoint
CREATE POLICY "organizations_billing_write" ON "organizations_billing" FOR ALL USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);
