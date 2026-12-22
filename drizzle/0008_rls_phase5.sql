-- RLS para tabelas da Fase 5 (Ferramentas avançadas).
-- Mesma abordagem das fases anteriores: contexto via GUCs `app.org_id` / `app.user_id`.
--
-- IMPORTANTE (semântica "fail-open" documentada): quando o contexto de tenant NÃO
-- foi definido na transação, a policy não restringe a linha. Isso evita derrubar
-- caminhos que ainda não chamam `withContext` (ex.: worker de IA). Quando o contexto
-- É definido, o isolamento é aplicado estritamente. O objetivo é migrar todos os
-- módulos para `withContext` e então remover o fail-open (Fase 9).
--
-- Em PGlite (superusuário) as policies ficam inativas; em produção valem com role
-- não-owner (ou FORCE ROW LEVEL SECURITY).

ALTER TABLE "editor_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "editor_sessions_select" ON "editor_sessions";--> statement-breakpoint
CREATE POLICY "editor_sessions_select" ON "editor_sessions" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "editor_sessions_insert" ON "editor_sessions";--> statement-breakpoint
CREATE POLICY "editor_sessions_insert" ON "editor_sessions" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "editor_sessions_update" ON "editor_sessions";--> statement-breakpoint
CREATE POLICY "editor_sessions_update" ON "editor_sessions" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "editor_sessions_delete" ON "editor_sessions";--> statement-breakpoint
CREATE POLICY "editor_sessions_delete" ON "editor_sessions" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);
