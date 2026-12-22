# BANCO DE DADOS

> PostgreSQL 16 + Drizzle ORM. Modelo preparado para multi-tenant (organizações) desde o primeiro dia.
> Status: **proposta**. Nenhuma migration foi criada.

---

## 1. Princípios

1. Toda tabela de domínio tem `id` (UUID v7), `organization_id`, `created_at`, `updated_at`.
2. Exclusão preferencialmente **lógica** (`deleted_at`) em entidades de negócio; física em dados efêmeros.
3. Valores monetários/créditos em **inteiro** (`bigint`), nunca `float`.
4. Ledger de créditos **append-only**: nunca `UPDATE` em `credit_transactions`.
5. Idempotência garantida por `UNIQUE` em chaves naturais (`external_id`, `event_id`, `idempotency_key`).
6. RLS habilitado em todas as tabelas com `organization_id`.
7. Índices sempre iniciando por `organization_id` quando a consulta é por tenant.

---

## 2. Diagrama ER (macro)

```mermaid
erDiagram
  USERS ||--o{ MEMBERSHIPS : has
  ORGANIZATIONS ||--o{ MEMBERSHIPS : has
  ORGANIZATIONS ||--o{ PROJECTS : owns
  ORGANIZATIONS ||--o{ ASSETS : owns
  ORGANIZATIONS ||--o{ CHARACTERS : owns
  ORGANIZATIONS ||--o{ WORKFLOWS : owns
  ORGANIZATIONS ||--|| CREDIT_ACCOUNTS : has
  ORGANIZATIONS ||--o{ SUBSCRIPTIONS : has
  ORGANIZATIONS ||--o{ PAYMENTS : has

  ROLES ||--o{ MEMBERSHIPS : grants
  ROLE_PERMISSIONS }o--|| ROLES : maps
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : maps

  PLANS ||--o{ SUBSCRIPTIONS : defines
  SUBSCRIPTIONS ||--o{ PAYMENTS : bills
  PAYMENTS ||--o{ INVOICES : generates

  CREDIT_ACCOUNTS ||--o{ CREDIT_TRANSACTIONS : logs
  CREDIT_TRANSACTIONS }o--|| CREDIT_BUCKETS : consumes

  AI_PROVIDERS ||--o{ AI_MODELS : offers
  AI_MODELS ||--o{ AI_TASKS : executes
  AI_TASKS }o--|| ASSETS : produces
  AI_TASKS }o--o| PROJECTS : belongs

  PROJECTS ||--o{ ASSETS : groups
  PROJECTS ||--o{ CHARACTERS : uses
  PROJECTS ||--o{ WORKFLOW_EXECUTIONS : runs

  CHARACTERS ||--o{ CHARACTER_REFERENCES : has

  WORKFLOWS ||--o{ WORKFLOW_NODES : contains
  WORKFLOWS ||--o{ WORKFLOW_EDGES : contains
  WORKFLOWS ||--o{ WORKFLOW_EXECUTIONS : runs
  WORKFLOW_EXECUTIONS ||--o{ NODE_RUNS : produces
  NODE_RUNS }o--o| AI_TASKS : triggers

  PROMPTS }o--o| ORGANIZATIONS : private_to
  TEMPLATES }o--o| ORGANIZATIONS : private_to

  WEBHOOK_EVENTS }o--|| PAYMENTS : relates
  AUDIT_LOGS }o--|| ORGANIZATIONS : records
  NOTIFICATIONS }o--|| USERS : targets
```

---

## 3. Dicionário de tabelas

### 3.1 Identidade e acesso

| Tabela | Colunas principais | Regras |
|---|---|---|
| `users` | id, email (unique, lower), password_hash, name, avatar_url, email_verified_at, locale, theme, last_login_at, deleted_at | e-mail único global |
| `organizations` | id, name, slug (unique), plan_id, owner_user_id, settings jsonb, deleted_at | slug imutável |
| `memberships` | id, organization_id, user_id, role_id, status, invited_by, joined_at | unique(org,user) |
| `roles` | id, organization_id (null = sistema), key, name, is_system | `owner`, `admin`, `member`, `viewer` |
| `permissions` | id, key, description | catálogo fixo |
| `role_permissions` | role_id, permission_id | PK composta |
| `sessions` | id, user_id, token_hash, ip, user_agent, expires_at, revoked_at | rotação de token |
| `password_resets` | id, user_id, token_hash, expires_at, used_at | uso único |
| `email_verifications` | id, user_id, token_hash, expires_at, used_at | uso único |

### 3.2 Comercial

| Tabela | Colunas principais | Regras |
|---|---|---|
| `plans` | id, key, name, price_cents, currency, interval, credits_per_cycle, features jsonb, is_active, version | versionamento de preço |
| `subscriptions` | id, organization_id, plan_id, status, current_period_start, current_period_end, cancel_at_period_end, gateway, gateway_subscription_id, trial_ends_at | status: trialing/active/past_due/canceled/expired |
| `payments` | id, organization_id, subscription_id, gateway, gateway_payment_id (unique), status, amount_cents, currency, method, paid_at, refunded_at, metadata jsonb | idempotente por gateway id |
| `invoices` | id, organization_id, payment_id, number, url, issued_at | documento fiscal/link |
| `coupons` | id, code (unique), percent_off, amount_off_cents, max_redemptions, expires_at, is_active | — |
| `coupon_redemptions` | id, coupon_id, organization_id, redeemed_at | unique(coupon,org) |
| `webhook_events` | id, gateway, event_id (unique), type, payload jsonb, status, processed_at, error | **dedupe obrigatório** |

### 3.3 Créditos

| Tabela | Colunas principais | Regras |
|---|---|---|
| `credit_accounts` | id, organization_id (unique), balance_cached, updated_at | cache do saldo |
| `credit_buckets` | id, organization_id, kind (promo/subscription/purchased), amount_initial, amount_remaining, expires_at, source_id | consumo FIFO por expiração |
| `credit_transactions` | id, organization_id, bucket_id, type (grant/reserve/consume/refund/expire/adjust), amount, balance_after, reason, idempotency_key (unique), task_id, actor_user_id, metadata jsonb, created_at | **append-only** |
| `credit_reservations` | id, organization_id, task_id, amount, status (held/consumed/released), expires_at | evita saldo negativo |

**Regras de consumo:**
1. Reserva → cria `reserve` negativo e `held`.
2. Sucesso → `consume` definitivo e libera `held`.
3. Falha → `refund` e libera `held`.
4. Expiração → job diário consome buckets vencidos com `type='expire'`.
5. `balance_cached` só é atualizado na mesma transação do lançamento.

### 3.4 IA e tarefas

| Tabela | Colunas principais | Regras |
|---|---|---|
| `ai_providers` | id, key (unique), name, base_url, auth_type, is_enabled, health_status, config jsonb | credenciais **não** aqui (env/secret store) |
| `ai_models` | id, provider_id, key, display_name, capabilities text[], input_schema jsonb, limits jsonb, unit_cost jsonb, is_active | custo versionado |
| `ai_tasks` | id, organization_id, project_id, model_id, capability, status, input jsonb, output jsonb, external_id, attempts, max_attempts, error_code, error_message, credits_reserved, credits_consumed, started_at, finished_at, heartbeat_at, idempotency_key | índices por (status, created_at) |
| `ai_task_events` | id, task_id, type, message, payload jsonb, created_at | log append-only |

### 3.5 Conteúdo

| Tabela | Colunas principais | Regras |
|---|---|---|
| `projects` | id, organization_id, name, description, status, cover_asset_id, deleted_at | unidade central |
| `assets` | id, organization_id, project_id, kind (image/video/audio/doc), storage_key, mime, size_bytes, width, height, duration_s, checksum, source (upload/generated), task_id, metadata jsonb, deleted_at | checksum para dedupe |
| `characters` | id, organization_id, name, description, primary_asset_id, attributes jsonb, identity_config jsonb, voice_id, status | identidade |
| `character_references` | id, character_id, asset_id, role (face/body/outfit/style), weight | múltiplas refs |
| `prompts` | id, organization_id (null = público), title, body, category, tags text[], is_public, created_by | biblioteca |
| `templates` | id, organization_id (null = público), kind, title, payload jsonb, preview_asset_id, is_public, version | templates |
| `favorites` | id, user_id, entity_type, entity_id | unique(user,type,id) |

### 3.6 Workflow

| Tabela | Colunas principais | Regras |
|---|---|---|
| `workflows` | id, organization_id, name, description, version, definition jsonb, is_template, created_by | definição versionada |
| `workflow_nodes` | id, workflow_id, node_key, type, config jsonb, position_x, position_y | opcional (pode viver no jsonb) |
| `workflow_edges` | id, workflow_id, source_node_key, target_node_key, source_handle, target_handle | — |
| `workflow_executions` | id, workflow_id, organization_id, status, input jsonb, output jsonb, credits_reserved, credits_consumed, started_at, finished_at, error | — |
| `node_runs` | id, execution_id, node_key, status, inputs jsonb, outputs jsonb, ai_task_id, attempts, started_at, finished_at, error | retomada |

### 3.7 Operação

| Tabela | Colunas principais | Regras |
|---|---|---|
| `notifications` | id, user_id, type, title, body, read_at, action_url | — |
| `audit_logs` | id, organization_id, actor_user_id, action, entity_type, entity_id, before jsonb, after jsonb, ip, created_at | append-only |
| `moderation_flags` | id, organization_id, task_id, prompt_excerpt, categories text[], score, decision (allow/review/block), reviewer_id | revisão humana |
| `api_keys` | id, organization_id, name, key_hash, scopes text[], last_used_at, revoked_at | futuro (API pública) |
| `feature_flags` | id, key, description, enabled, rollout_percent, org_allowlist | rollout |

---

## 4. Constraints e índices essenciais

| Tabela | Constraint/Índice | Motivo |
|---|---|---|
| `users` | `UNIQUE (lower(email))` | evitar duplicidade |
| `memberships` | `UNIQUE (organization_id, user_id)` | 1 vínculo por org |
| `credit_transactions` | `UNIQUE (idempotency_key)` | evitar crédito dobrado |
| `credit_transactions` | índice `(organization_id, created_at DESC)` | extrato |
| `credit_buckets` | índice `(organization_id, expires_at)` | expiração FIFO |
| `payments` | `UNIQUE (gateway, gateway_payment_id)` | idempotência |
| `webhook_events` | `UNIQUE (gateway, event_id)` | dedupe |
| `ai_tasks` | índice `(status, created_at)` | worker |
| `ai_tasks` | índice `(organization_id, created_at DESC)` | histórico |
| `assets` | índice `(organization_id, kind, created_at DESC)` | biblioteca |
| `assets` | `UNIQUE (organization_id, checksum)` | dedupe de upload |
| `node_runs` | `UNIQUE (execution_id, node_key)` | retomada |
| `notifications` | índice `(user_id, read_at)` | badge |

**Check constraints úteis:**
- `balance_cached >= 0`
- `credit_buckets.amount_remaining >= 0 AND amount_remaining <= amount_initial`
- `payments.amount_cents > 0`
- `subscriptions.current_period_end > current_period_start`

---

## 5. Isolamento multi-tenant (RLS)

Modelo **fail-closed** desde a Fase 10. O detalhamento operacional (papéis,
variáveis de ambiente, checklist de produção e testes) está em
[`RLS.md`](RLS.md).

```sql
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets FORCE ROW LEVEL SECURITY;

CREATE POLICY assets_tenant_select ON assets FOR SELECT USING (
  organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
);
-- + policies de INSERT/UPDATE/DELETE com o mesmo predicado
```

Regras de aplicação:
1. A conexão define `set_config('app.org_id', '<uuid>', true)` por transação
   (via `withContext`/`withTenant` em `src/db/context.ts`).
2. Sem contexto, a policy retorna zero linhas — não há fail-open.
3. `orion_app` é o papel de runtime (NOLOGIN, NOBYPASSRLS); o papel de login em
   produção deve ser não-owner e receber `GRANT orion_app`.
4. Caminhos cross-tenant legítimos (webhooks, worker de IA, convites) usam
   `DATABASE_URL_SYSTEM` com `BYPASSRLS`.
5. Teste automatizado: como `orion_app`, usuário de org A não lê nem altera
   linhas da org B (`tests/integration/rls-strict.test.ts`).
6. Nunca montar SQL com `organization_id` vindo do cliente.

---

## 6. Estratégias de exclusão e retenção

| Entidade | Estratégia | Retenção |
|---|---|---|
| Usuário | soft delete + anonimização após 30 dias | 30 dias para reverter |
| Organização | soft delete; dados mantidos 90 dias | 90 dias |
| Assets gerados | hard delete no storage após 30 dias de exclusão lógica | conforme plano |
| `ai_tasks` | mantidas 180 dias; agregados mantidos | 180 dias |
| `audit_logs` | mantidos 24 meses | legal |
| `webhook_events` payload | 90 dias; metadados 24 meses | operacional |
| Prompts moderados/bloqueados | 12 meses (evidência) | legal/segurança |
| Dados de pagamento | conforme obrigação fiscal (5 anos) | legal |

> A política de retenção deve estar alinhada ao texto público de Privacidade. Não prometer prazo que o banco não cumpre.

---

## 7. Migrações e versionamento

- Migrations **forward-only**, revisadas em PR.
- Nunca alterar migration já aplicada em produção.
- Toda migration destrutiva exige: backup verificado + plano de rollback + janela.
- Seed de `permissions`, `roles` de sistema e `plans` versionado em código.

---

## 8. Consultas críticas (para revisão de performance)

| Consulta | Índice necessário |
|---|---|
| Saldo atual da org | `credit_accounts (organization_id)` |
| Extrato paginado | `credit_transactions (organization_id, created_at DESC)` |
| Tarefas em processamento | `ai_tasks (status, heartbeat_at)` |
| Histórico de gerações | `assets (organization_id, created_at DESC)` |
| Consumo do mês | `credit_transactions (organization_id, type, created_at)` + agregação |
| Tarefas órfãs | `ai_tasks (status, heartbeat_at)` com `heartbeat < now() - interval` |

---

## 9. Dados sensíveis

| Dado | Tratamento |
|---|---|
| Senha | hash forte (Argon2id), nunca reversível |
| Token de sessão | hash no banco |
| Chave de provedor de IA | secret manager, nunca no banco em texto |
| Áudio de voz clonada | criptografia em repouso + consentimento + retenção curta |
| Documento fiscal | acesso restrito + auditoria |
| IP | retenção curta, uso antifraude |

---

## 10. Decisões pendentes de aprovação

1. Modelo **org-only** ou também "conta pessoal" implícita? (recomendo org pessoal criada no signup).
2. Créditos pertencem à **organização** (recomendado) ou ao usuário?
3. Buckets de crédito com expiração? (recomendo: promo expira, comprado não).
4. Retenção de assets no plano gratuito (recomendo 30 dias).
