# RLS — Isolamento multi-tenant (Fase 10)

> **Estado:** endurecimento concluído. As policies são **fail-closed**: sem contexto
> de tenant na transação, nenhuma linha de tenant é visível ou gravável.
>
> Migração: [`drizzle/0018_rls_strict.sql`](../drizzle/0018_rls_strict.sql)

---

## 1. Modelo em uma frase

Toda tabela de tenant tem `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`,
e as policies comparam `organization_id` com o GUC `app.org_id` definido **por
transação**. O contexto vem sempre da sessão autenticada no servidor — nunca do
corpo, query string ou cabeçalho enviado pelo cliente.

```sql
organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid
```

Quando `app.org_id` não está definido, `NULLIF(...)` retorna `NULL` e a comparação
é `NULL` (falsa). Resultado: **zero linhas** no `SELECT`, e `INSERT`/`UPDATE`
bloqueados pelo `WITH CHECK`.

---

## 2. Papéis do banco

| Papel | Uso | RLS | Observações |
|---|---|---|---|
| owner das tabelas | migrações e seed | ignorada (owner) | `FORCE` também sujeita o owner, exceto superusuário |
| `orion_app` | runtime da aplicação | **aplicada** | criado pela migration como `NOLOGIN NOBYPASSRLS`; recebe DML em todas as tabelas |
| papel de sistema | webhooks, worker de IA, convites | **ignorada** (`BYPASSRLS`) | configurado em `DATABASE_URL_SYSTEM` |

> `orion_app` é um **grantee**, não necessariamente o usuário de login. Em produção,
> crie um papel de login não-owner e conceda `orion_app` a ele:
>
> ```sql
> CREATE ROLE orion_login LOGIN PASSWORD '...';
> GRANT orion_app TO orion_login;
> ```
>
> O importante é que o papel de login **não seja owner** das tabelas, não seja
> superusuário e não tenha `BYPASSRLS`.

### Variáveis de ambiente

| Variável | Papel esperado | Usada por |
|---|---|---|
| `DATABASE_URL` | não-owner, sem `BYPASSRLS` (ex.: `orion_login`) | aplicação, rotas, Server Components |
| `DATABASE_URL_SYSTEM` | `BYPASSRLS` | webhooks Stripe/Mercado Pago/FAL, worker de IA, aceite de convite |

Se `DATABASE_URL_SYSTEM` não estiver definida, o código cai para `DATABASE_URL`
(`src/db/client.ts`). **Isso só funciona se o papel de `DATABASE_URL` tiver
`BYPASSRLS`**; caso contrário, webhooks e worker deixam de enxergar/gravar as
tabelas protegidas. Em produção, configure as duas URLs.

Em desenvolvimento (PGlite) o runtime é superusuário e as policies ficam
dormentes. A prova de enforcement é feita no teste de integração com
`SET ROLE orion_app`.

---

## 3. Como usar o contexto

### Rotas de API

```ts
const db = await getDb();
const session = await requireAuth(db);
requireTenant(session);
requirePermission(session, PERMISSIONS.productRead);

return withTenant(db, session, async (tx) => {
  // todo acesso a tabela de tenant usa `tx`
  return jsonOk(await listProducts(tx, session.organization.id, { limit, offset }));
});
```

`withTenant(db, session, fn)` abre uma transação e define `app.org_id` e
`app.user_id` com `set_config(..., true)` (local à transação). Use sempre `tx`
dentro do callback.

### Fluxos sem sessão completa

```ts
// login/verificação: só o usuário é conhecido
await withContext(db, { userId }, async (tx) => { ... });

// cadastro: org e usuário ainda não têm sessão
await withContext(db, { organizationId, userId }, async (tx) => { ... });
```

### Regra prática

- **Leitura/escrita de tabela de tenant fora de `withContext`/`withTenant` retorna
  zero linhas ou falha.** Não há fallback.
- Services continuam recebendo `db`/`tx` e não abrem transação própria, exceto
  quando já usam `withContext` internamente (savepoint aninhado é permitido).

---

## 4. Cobertura

### Tabelas com RLS estrita (`organization_id`)

`audit_logs`, `usage_counters`, `credit_ledger`, `credit_wallets`, `subscriptions`,
`invoices`, `payment_transactions`, `invitations`, `organizations_billing`,
`ai_tasks`, `assets`, `characters`, `editor_sessions`, `studio_templates`,
`workflows`, `workflow_executions`, `workflow_node_logs`, `workflow_templates`,
`products`, `campaigns`, `ad_templates`, `mined_products`, `commercial_assets`,
`memberships`.

Cada uma tem quatro policies: `<tabela>_tenant_select`, `_insert`, `_update`,
`_delete`.

**Exceções dentro desse grupo:**

- `memberships_select` também permite `user_id = app.user_id`. É necessário no
  login, quando ainda não existe organização na sessão.
- `audit_logs` permite linhas com `organization_id IS NULL` apenas quando
  `actor_user_id = app.user_id` (eventos de identidade sem tenant).
- `organizations` é visível por `id = app.org_id` **ou** por vínculo em
  `memberships` do `app.user_id` (leitura da própria organização no login).

### Tabelas filhas sem `organization_id`

`generation_results`, `character_references`, `consistency_scores`,
`character_variations`.

As policies usam `EXISTS` contra o pai (`ai_tasks` ou `characters`). Como o pai
também tem RLS estrita, a subconsulta respeita o contexto — comportamento
verificado em PGlite e coberto por teste.

### Tabelas deliberadamente sem RLS

| Grupo | Tabelas | Motivo |
|---|---|---|
| Identidade | `users`, `sessions`, `email_verifications`, `password_resets` | escopadas por e-mail/token/sessão na aplicação; não são conteúdo de tenant |
| Catálogos globais | `plans`, `permissions`, `role_permissions`, `roles`, `ai_models`, `provider_costs` | compartilhados por todas as organizações (`roles.organization_id` nulo = papel de sistema) |

Essas tabelas **não** devem receber dados de tenant. Se um dia `roles` passar a
ter papéis customizados por organização, será preciso adicionar RLS e revisar o
seed.

### `webhook_events`

RLS habilitada com `FORCE` e **nenhuma policy**. O papel de runtime não lê nem
grava; somente o papel `BYPASSRLS` (`DATABASE_URL_SYSTEM`) processa webhooks.

---

## 5. Checklist de produção

1. Migrar com um papel owner (`npm run db:migrate`).
2. Criar o papel de login não-owner e conceder `orion_app`:
   ```sql
   CREATE ROLE orion_login LOGIN PASSWORD '...';
   GRANT orion_app TO orion_login;
   ```
3. Configurar:
   - `DATABASE_URL=postgresql://orion_login:...`
   - `DATABASE_URL_SYSTEM=postgresql://orion_system:...` (papel `BYPASSRLS`)
4. Rodar o seed com o papel de sistema/owner (o seed grava dados de demonstração
   em tabelas de tenant e não abre contexto):
   ```bash
   DATABASE_URL="$DATABASE_URL_SYSTEM" npm run db:seed
   ```
5. Validar manualmente:
   ```sql
   SET ROLE orion_app;
   SELECT count(*) FROM characters;          -- deve ser 0 sem contexto
   SELECT set_config('app.org_id', '<uuid>', true);
   SELECT count(*) FROM characters;          -- apenas da organização
   RESET ROLE;
   ```
6. Confirmar que webhooks e worker usam `DATABASE_URL_SYSTEM`.

---

## 6. Testes

| Arquivo | O que prova |
|---|---|
| `tests/integration/rls-phase2.test.ts` | catálogo: policies, `ENABLE`/`FORCE`, ausência de fail-open, `webhook_events` deny-all, papel `orion_app` sem bypass |
| `tests/integration/rls-strict.test.ts` | runtime como `orion_app`: zero linhas sem contexto, isolamento por org, bloqueio de insert/update/delete cruzado, tabelas filhas, deny-all em `webhook_events` |

```bash
npx vitest run tests/integration/rls-phase2.test.ts tests/integration/rls-strict.test.ts
```

---

## 7. Ao adicionar uma tabela de tenant

1. Inclua `organization_id NOT NULL` (ou defina a policy via pai, se for filha).
2. Adicione a tabela à lista da migration de RLS (ou crie uma nova migration
   explícita) com as quatro policies `*_tenant_*` e `FORCE ROW LEVEL SECURITY`.
3. Garanta que todo acesso passe por `withTenant`/`withContext`.
4. Adicione a tabela em `TENANT_TABLES` de `tests/integration/rls-phase2.test.ts`.
5. Se o caminho for cross-tenant legítimo, use `getSystemDb()` e documente o motivo.

> Migrações futuras que criem tabelas de tenant **não** ganham RLS automaticamente.
> A revisão de migration deve cobrar isso explicitamente.
