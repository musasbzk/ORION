-- RLS para tabelas da Fase 7 (Workflow Builder).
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

ALTER TABLE "workflows" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "workflows_select" ON "workflows";--> statement-breakpoint
CREATE POLICY "workflows_select" ON "workflows" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflows_insert" ON "workflows";--> statement-breakpoint
CREATE POLICY "workflows_insert" ON "workflows" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflows_update" ON "workflows";--> statement-breakpoint
CREATE POLICY "workflows_update" ON "workflows" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflows_delete" ON "workflows";--> statement-breakpoint
CREATE POLICY "workflows_delete" ON "workflows" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
); --> statement-breakpoint

ALTER TABLE "workflow_executions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_executions_select" ON "workflow_executions";--> statement-breakpoint
CREATE POLICY "workflow_executions_select" ON "workflow_executions" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_executions_insert" ON "workflow_executions";--> statement-breakpoint
CREATE POLICY "workflow_executions_insert" ON "workflow_executions" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_executions_update" ON "workflow_executions";--> statement-breakpoint
CREATE POLICY "workflow_executions_update" ON "workflow_executions" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_executions_delete" ON "workflow_executions";--> statement-breakpoint
CREATE POLICY "workflow_executions_delete" ON "workflow_executions" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
); --> statement-breakpoint

ALTER TABLE "workflow_node_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_node_logs_select" ON "workflow_node_logs";--> statement-breakpoint
CREATE POLICY "workflow_node_logs_select" ON "workflow_node_logs" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_node_logs_insert" ON "workflow_node_logs";--> statement-breakpoint
CREATE POLICY "workflow_node_logs_insert" ON "workflow_node_logs" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_node_logs_update" ON "workflow_node_logs";--> statement-breakpoint
CREATE POLICY "workflow_node_logs_update" ON "workflow_node_logs" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_node_logs_delete" ON "workflow_node_logs";--> statement-breakpoint
CREATE POLICY "workflow_node_logs_delete" ON "workflow_node_logs" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
); --> statement-breakpoint

ALTER TABLE "workflow_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_templates_select" ON "workflow_templates";--> statement-breakpoint
CREATE POLICY "workflow_templates_select" ON "workflow_templates" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_templates_insert" ON "workflow_templates";--> statement-breakpoint
CREATE POLICY "workflow_templates_insert" ON "workflow_templates" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_templates_update" ON "workflow_templates";--> statement-breakpoint
CREATE POLICY "workflow_templates_update" ON "workflow_templates" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "workflow_templates_delete" ON "workflow_templates";--> statement-breakpoint
CREATE POLICY "workflow_templates_delete" ON "workflow_templates" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);