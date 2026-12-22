-- ============================================================================
-- Fase 10 — Endurecimento de RLS (fail-closed)
-- ============================================================================
-- Substitui a semântica "fail-open" das fases anteriores por policies estritas:
-- quando `app.org_id` NÃO está definido na transação, NENHUMA linha de tenant é
-- visível/gravável. Todo acesso a tabela de tenant deve rodar dentro de
-- `withContext` / `withTenant` (src/db/context.ts).
--
-- Papéis:
--   * owner das tabelas  -> usado apenas por migrações/seed.
--   * orion_app          -> papel de runtime (NOLOGIN, NOBYPASSRLS) com DML.
--   * DATABASE_URL_SYSTEM-> papel BYPASSRLS para caminhos cross-tenant legítimos
--                           (webhooks de pagamento, worker de IA, convites).
--
-- Tabelas SEM RLS (documentado em docs/RLS.md):
--   * identidade: users, sessions, email_verifications, password_resets
--   * catálogos globais: plans, permissions, role_permissions, roles (papéis de
--     sistema têm organization_id NULL), ai_models, provider_costs
--   * webhook_events: RLS habilitada SEM policies (nega tudo que não seja bypass)
-- ============================================================================

-- 1) Papel de runtime ---------------------------------------------------------
DO $do$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'orion_app') THEN
    BEGIN
      CREATE ROLE orion_app NOLOGIN NOBYPASSRLS;
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'Sem privilégio para criar orion_app; crie manualmente um papel NOLOGIN NOBYPASSRLS.';
    END;
  ELSE
    ALTER ROLE orion_app NOLOGIN NOBYPASSRLS;
  END IF;
END
$do$;--> statement-breakpoint

-- 2) Grants do papel de runtime ----------------------------------------------
DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'orion_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO orion_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO orion_app';
    EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO orion_app';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO orion_app';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO orion_app';
  END IF;
END
$do$;--> statement-breakpoint

-- 3) Tabelas de tenant com `organization_id` ---------------------------------
-- Policies uniformes: SELECT/UPDATE/DELETE usam USING, INSERT/UPDATE usam
-- WITH CHECK. O contexto vem SEMPRE da sessão, nunca do cliente.
DO $do$
DECLARE
  t text;
  p record;
  tables text[] := ARRAY[
    'audit_logs',
    'usage_counters',
    'credit_ledger',
    'credit_wallets',
    'subscriptions',
    'invoices',
    'payment_transactions',
    'invitations',
    'organizations_billing',
    'ai_tasks',
    'assets',
    'characters',
    'editor_sessions',
    'studio_templates',
    'workflows',
    'workflow_executions',
    'workflow_node_logs',
    'workflow_templates',
    'products',
    'campaigns',
    'ad_templates',
    'mined_products',
    'commercial_assets'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);

    FOR p IN
      SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
    END LOOP;

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT USING (organization_id = NULLIF(current_setting(''app.org_id'', TRUE), '''')::uuid)',
      t || '_tenant_select', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (organization_id = NULLIF(current_setting(''app.org_id'', TRUE), '''')::uuid)',
      t || '_tenant_insert', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE USING (organization_id = NULLIF(current_setting(''app.org_id'', TRUE), '''')::uuid) WITH CHECK (organization_id = NULLIF(current_setting(''app.org_id'', TRUE), '''')::uuid)',
      t || '_tenant_update', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE USING (organization_id = NULLIF(current_setting(''app.org_id'', TRUE), '''')::uuid)',
      t || '_tenant_delete', t
    );
  END LOOP;
END
$do$;--> statement-breakpoint

-- 4) `audit_logs` — exceção controlada para eventos sem organização ----------
-- Eventos de identidade (ex.: verificação de e-mail) podem não ter organização.
-- Permitimos apenas linhas sem organização cujo ator é o usuário autenticado;
-- o restante continua estritamente isolado por `app.org_id`.
DO $do$
DECLARE
  p record;
BEGIN
  EXECUTE 'ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY';

  FOR p IN
    SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'audit_logs'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.audit_logs', p.policyname);
  END LOOP;

  EXECUTE $p$
    CREATE POLICY audit_logs_tenant_select ON public.audit_logs FOR SELECT USING (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
      OR (
        organization_id IS NULL
        AND actor_user_id = NULLIF(current_setting('app.user_id', TRUE), '')::uuid
      )
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY audit_logs_tenant_insert ON public.audit_logs FOR INSERT WITH CHECK (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
      OR (
        organization_id IS NULL
        AND actor_user_id = NULLIF(current_setting('app.user_id', TRUE), '')::uuid
      )
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY audit_logs_tenant_update ON public.audit_logs FOR UPDATE USING (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    ) WITH CHECK (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY audit_logs_tenant_delete ON public.audit_logs FOR DELETE USING (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    )
  $p$;
END
$do$;--> statement-breakpoint

-- 5) `memberships` — leitura também pelo próprio usuário ----------------------
-- Necessário no login: antes de existir sessão, o contexto é apenas `app.user_id`.
DO $do$
DECLARE
  p record;
BEGIN
  EXECUTE 'ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE public.memberships FORCE ROW LEVEL SECURITY';

  FOR p IN
    SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'memberships'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.memberships', p.policyname);
  END LOOP;

  EXECUTE $p$
    CREATE POLICY memberships_tenant_select ON public.memberships FOR SELECT USING (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
      OR user_id = NULLIF(current_setting('app.user_id', TRUE), '')::uuid
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY memberships_tenant_insert ON public.memberships FOR INSERT WITH CHECK (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY memberships_tenant_update ON public.memberships FOR UPDATE USING (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    ) WITH CHECK (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY memberships_tenant_delete ON public.memberships FOR DELETE USING (
      organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    )
  $p$;
END
$do$;--> statement-breakpoint

-- 6) `organizations` — visível pela própria org ou por membros ----------------
DO $do$
DECLARE
  p record;
BEGIN
  EXECUTE 'ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE public.organizations FORCE ROW LEVEL SECURITY';

  FOR p IN
    SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'organizations'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.organizations', p.policyname);
  END LOOP;

  EXECUTE $p$
    CREATE POLICY organizations_tenant_select ON public.organizations FOR SELECT USING (
      id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
      OR EXISTS (
        SELECT 1 FROM public.memberships m
        WHERE m.organization_id = organizations.id
          AND m.user_id = NULLIF(current_setting('app.user_id', TRUE), '')::uuid
      )
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY organizations_tenant_insert ON public.organizations FOR INSERT WITH CHECK (
      id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY organizations_tenant_update ON public.organizations FOR UPDATE USING (
      id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    ) WITH CHECK (
      id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    )
  $p$;
  EXECUTE $p$
    CREATE POLICY organizations_tenant_delete ON public.organizations FOR DELETE USING (
      id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
    )
  $p$;
END
$do$;--> statement-breakpoint

-- 7) Tabelas filhas sem `organization_id` ------------------------------------
-- A policy usa EXISTS contra a tabela pai. Como o pai também tem RLS estrita,
-- a subconsulta respeita o contexto (verificado em PGlite).
DO $do$
DECLARE
  spec record;
BEGIN
  FOR spec IN
    SELECT * FROM (VALUES
      ('generation_results', 'ai_tasks', 'task_id'),
      ('character_references', 'characters', 'character_id'),
      ('consistency_scores', 'characters', 'character_id'),
      ('character_variations', 'characters', 'character_id')
    ) AS s(child_table, parent_table, parent_column)
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', spec.child_table);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', spec.child_table);

    IF EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = spec.child_table
    ) THEN
      EXECUTE (
        SELECT string_agg(
          format('DROP POLICY %I ON public.%I', policyname, spec.child_table),
          '; '
        )
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = spec.child_table
      );
    END IF;

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT USING (EXISTS (SELECT 1 FROM public.%I parent WHERE parent.id = public.%I.%I))',
      spec.child_table || '_tenant_select', spec.child_table, spec.parent_table, spec.child_table, spec.parent_column
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.%I parent WHERE parent.id = public.%I.%I))',
      spec.child_table || '_tenant_insert', spec.child_table, spec.parent_table, spec.child_table, spec.parent_column
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE USING (EXISTS (SELECT 1 FROM public.%I parent WHERE parent.id = public.%I.%I)) WITH CHECK (EXISTS (SELECT 1 FROM public.%I parent WHERE parent.id = public.%I.%I))',
      spec.child_table || '_tenant_update', spec.child_table, spec.parent_table, spec.child_table, spec.parent_column, spec.parent_table, spec.child_table, spec.parent_column
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE USING (EXISTS (SELECT 1 FROM public.%I parent WHERE parent.id = public.%I.%I))',
      spec.child_table || '_tenant_delete', spec.child_table, spec.parent_table, spec.child_table, spec.parent_column
    );
  END LOOP;
END
$do$;--> statement-breakpoint

-- 8) `webhook_events` — deny-all para o papel de runtime ---------------------
-- Só o papel BYPASSRLS (DATABASE_URL_SYSTEM) processa webhooks.
DO $do$
DECLARE
  p record;
BEGIN
  EXECUTE 'ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE public.webhook_events FORCE ROW LEVEL SECURITY';

  FOR p IN
    SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'webhook_events'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.webhook_events', p.policyname);
  END LOOP;
END
$do$;--> statement-breakpoint
