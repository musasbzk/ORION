-- Isolamento multi-tenant (defesa em profundidade).
-- A aplicação escopa toda consulta por `organization_id` (camada de repositório),
-- e o banco reforça o isolamento quando o runtime NÃO é o owner das tabelas.
--
-- Contexto definido por transação (`SET LOCAL`):
--   app.org_id  -> organização da requisição
--   app.user_id -> usuário autenticado (usado no login, antes de existir sessão)
--
-- Observação honesta: em desenvolvimento o PGlite conecta como superusuário,
-- portanto as policies ficam inativas localmente. Em produção, o papel de runtime
-- deve ser NÃO-owner (ou usar FORCE ROW LEVEL SECURITY) para que valham.
-- A cobertura de isolamento na Fase 1 é feita por testes de repositório.

ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "memberships_select" ON "memberships" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR "user_id" = NULLIF(current_setting('app.user_id', TRUE), '')::uuid
);--> statement-breakpoint
CREATE POLICY "memberships_insert" ON "memberships" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint
CREATE POLICY "memberships_update" ON "memberships" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint
CREATE POLICY "memberships_delete" ON "memberships" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint

ALTER TABLE "roles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "roles_select" ON "roles" FOR SELECT USING (
  "organization_id" IS NULL
  OR "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint
CREATE POLICY "roles_write" ON "roles" FOR ALL USING (
  "organization_id" IS NOT NULL
  AND "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
) WITH CHECK (
  "organization_id" IS NOT NULL
  AND "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint

ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "audit_logs_select" ON "audit_logs" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint
CREATE POLICY "audit_logs_insert" ON "audit_logs" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);--> statement-breakpoint

ALTER TABLE "usage_counters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "usage_counters_all" ON "usage_counters" FOR ALL USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);
