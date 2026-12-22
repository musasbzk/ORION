-- REPARO: as policies de RLS da Fase 3 viviam em `0005_rls_phase3.sql`, que nunca
-- entrou no journal de migrations do Drizzle — ou seja, nunca foram aplicadas.
-- Esta migration aplica as policies de `ai_tasks` e `assets` de forma idempotente.
--
-- Semântica "fail-open" documentada: sem contexto de tenant (`app.org_id`) na
-- transação, a policy não restringe (necessário para o worker de IA, que roda fora
-- de sessão). Com contexto definido, o isolamento é estrito. A remoção do fail-open
-- está planejada para a Fase 9, junto com `withContext` em todos os módulos.
--
-- `ai_models` e `provider_costs` são catálogos globais e ficam sem RLS.
-- `generation_results` fica fora nesta rodada (nenhum módulo grava contexto ainda).

ALTER TABLE "ai_tasks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "ai_tasks_select" ON "ai_tasks";--> statement-breakpoint
CREATE POLICY "ai_tasks_select" ON "ai_tasks" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "ai_tasks_insert" ON "ai_tasks";--> statement-breakpoint
CREATE POLICY "ai_tasks_insert" ON "ai_tasks" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "ai_tasks_update" ON "ai_tasks";--> statement-breakpoint
CREATE POLICY "ai_tasks_update" ON "ai_tasks" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint

ALTER TABLE "assets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "assets_select" ON "assets";--> statement-breakpoint
CREATE POLICY "assets_select" ON "assets" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "assets_insert" ON "assets";--> statement-breakpoint
CREATE POLICY "assets_insert" ON "assets" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "assets_update" ON "assets";--> statement-breakpoint
CREATE POLICY "assets_update" ON "assets" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "assets_delete" ON "assets";--> statement-breakpoint
CREATE POLICY "assets_delete" ON "assets" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);
