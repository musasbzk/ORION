-- RLS para tabelas da Fase 8 (Comércio e conteúdo).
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

ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "products_select" ON "products";--> statement-breakpoint
CREATE POLICY "products_select" ON "products" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "products_insert" ON "products";--> statement-breakpoint
CREATE POLICY "products_insert" ON "products" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "products_update" ON "products";--> statement-breakpoint
CREATE POLICY "products_update" ON "products" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "products_delete" ON "products";--> statement-breakpoint
CREATE POLICY "products_delete" ON "products" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
); --> statement-breakpoint

ALTER TABLE "campaigns" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "campaigns_select" ON "campaigns";--> statement-breakpoint
CREATE POLICY "campaigns_select" ON "campaigns" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "campaigns_insert" ON "campaigns";--> statement-breakpoint
CREATE POLICY "campaigns_insert" ON "campaigns" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "campaigns_update" ON "campaigns";--> statement-breakpoint
CREATE POLICY "campaigns_update" ON "campaigns" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "campaigns_delete" ON "campaigns";--> statement-breakpoint
CREATE POLICY "campaigns_delete" ON "campaigns" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
); --> statement-breakpoint

ALTER TABLE "ad_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "ad_templates_select" ON "ad_templates";--> statement-breakpoint
CREATE POLICY "ad_templates_select" ON "ad_templates" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "ad_templates_insert" ON "ad_templates";--> statement-breakpoint
CREATE POLICY "ad_templates_insert" ON "ad_templates" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "ad_templates_update" ON "ad_templates";--> statement-breakpoint
CREATE POLICY "ad_templates_update" ON "ad_templates" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "ad_templates_delete" ON "ad_templates";--> statement-breakpoint
CREATE POLICY "ad_templates_delete" ON "ad_templates" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
); --> statement-breakpoint

ALTER TABLE "mined_products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "mined_products_select" ON "mined_products";--> statement-breakpoint
CREATE POLICY "mined_products_select" ON "mined_products" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "mined_products_insert" ON "mined_products";--> statement-breakpoint
CREATE POLICY "mined_products_insert" ON "mined_products" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "mined_products_update" ON "mined_products";--> statement-breakpoint
CREATE POLICY "mined_products_update" ON "mined_products" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "mined_products_delete" ON "mined_products";--> statement-breakpoint
CREATE POLICY "mined_products_delete" ON "mined_products" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
); --> statement-breakpoint

ALTER TABLE "commercial_assets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS "commercial_assets_select" ON "commercial_assets";--> statement-breakpoint
CREATE POLICY "commercial_assets_select" ON "commercial_assets" FOR SELECT USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "commercial_assets_insert" ON "commercial_assets";--> statement-breakpoint
CREATE POLICY "commercial_assets_insert" ON "commercial_assets" FOR INSERT WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "commercial_assets_update" ON "commercial_assets";--> statement-breakpoint
CREATE POLICY "commercial_assets_update" ON "commercial_assets" FOR UPDATE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
) WITH CHECK (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);--> statement-breakpoint
DROP POLICY IF EXISTS "commercial_assets_delete" ON "commercial_assets";--> statement-breakpoint
CREATE POLICY "commercial_assets_delete" ON "commercial_assets" FOR DELETE USING (
  "organization_id" = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
  OR COALESCE(current_setting('app.org_id', TRUE), '') = ''
);