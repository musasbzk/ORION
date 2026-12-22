-- RLS para tabelas da Fase 6 (Studio Universal).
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

ALTER TABLE "studio_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "studio_templates_select" ON "studio_templates";--> statement-breakpoint
CREATE POLICY "studio_templates_select" ON "studio_templates" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "studio_templates_insert" ON "studio_templates";--> statement-breakpoint
CREATE POLICY "studio_templates_insert" ON "studio_templates" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "studio_templates_update" ON "studio_templates";--> statement-breakpoint
CREATE POLICY "studio_templates_update" ON "studio_templates" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "studio_templates_delete" ON "studio_templates";--> statement-breakpoint
CREATE POLICY "studio_templates_delete" ON "studio_templates" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);
