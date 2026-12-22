# API DOCUMENTATION (especificação)

> **Status:** especificação de planejamento. Nenhum endpoint implementado.
> Convenções: REST, JSON, `/api/v1`, autenticação por sessão (cookie) ou `Bearer` (API key futura).

---

## 1. Convenções

| Item | Regra |
|---|---|
| Base | `https://app.<dominio>/api/v1` |
| Auth | sessão `httpOnly`; API key para integrações |
| Tenant | derivado da sessão — **nunca** do body |
| IDs | UUID v7 |
| Datas | ISO 8601 UTC |
| Dinheiro | inteiro em centavos |
| Créditos | inteiro |
| Erro | `{ "error": { "code": "...", "message": "...", "details": {...} } }` |
| Paginação | `?limit=20&cursor=<opaque>` → `{ data, nextCursor }` |
| Idempotência | header `Idempotency-Key` em POST que consome crédito |

### Códigos de erro

| HTTP | code | Quando |
|---|---|---|
| 400 | `VALIDATION_ERROR` | schema inválido |
| 401 | `UNAUTHENTICATED` | sem sessão |
| 403 | `FORBIDDEN` | sem permissão |
| 404 | `NOT_FOUND` | recurso inexistente ou de outro tenant |
| 409 | `CONFLICT` | estado incompatível |
| 402 | `INSUFFICIENT_CREDITS` | saldo insuficiente |
| 422 | `CONTENT_BLOCKED` | moderação |
| 429 | `RATE_LIMITED` | limite |
| 502 | `PROVIDER_ERROR` | falha do provedor |
| 504 | `PROVIDER_TIMEOUT` | timeout |

---

## 2. Auth

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/signup` | cria usuário + org pessoal |
| POST | `/auth/login` | cria sessão |
| POST | `/auth/logout` | encerra sessão |
| POST | `/auth/verify-email` | confirma e-mail |
| POST | `/auth/forgot-password` | envia reset |
| POST | `/auth/reset-password` | troca senha |
| GET | `/auth/session` | usuário + org + permissões |
| GET | `/auth/sessions` | sessões ativas |
| DELETE | `/auth/sessions/:id` | revoga sessão |

---

## 3. Organização e membros

| Método | Rota | Permissão |
|---|---|---|
| GET | `/org` | member |
| PATCH | `/org` | admin |
| GET | `/org/members` | member |
| POST | `/org/invites` | admin |
| DELETE | `/org/members/:id` | admin |
| PATCH | `/org/members/:id/role` | owner |

---

## 4. Créditos

| Método | Rota | Descrição |
|---|---|---|
| GET | `/credits/balance` | saldo + buckets |
| GET | `/credits/transactions` | extrato paginado |
| POST | `/credits/estimate` | estimativa para um modelo+params |
| GET | `/credits/usage` | consumo agregado por período |

`POST /credits/estimate`
```json
{ "modelKey": "imagem-x", "params": { "width": 1024, "height": 1024, "count": 4 } }
```
→ `{ "credits": 24, "brl": 1.20, "marginOk": true }`

---

## 5. Planos e cobrança

| Método | Rota | Descrição |
|---|---|---|
| GET | `/plans` | catálogo público |
| GET | `/billing/subscription` | assinatura atual |
| POST | `/billing/checkout` | cria sessão de checkout |
| POST | `/billing/portal` | portal do cliente |
| POST | `/billing/cancel` | agenda cancelamento |
| GET | `/billing/invoices` | faturas |
| POST | `/webhooks/payments/:gateway` | **público, assinado** |

> O webhook é o **único** caminho que libera crédito de compra.

---

## 6. Tarefas de IA

| Método | Rota | Descrição |
|---|---|---|
| POST | `/ai/tasks` | cria tarefa (consome/reserva crédito) |
| GET | `/ai/tasks/:id` | status |
| GET | `/ai/tasks` | lista com filtros |
| POST | `/ai/tasks/:id/cancel` | cancela (quando suportado) |
| GET | `/ai/tasks/:id/events` | log de eventos |
| GET | `/ai/stream/:id` | SSE de progresso |

`POST /ai/tasks`
```json
{
  "capability": "image.generate",
  "modelKey": "imagem-x",
  "params": { "prompt": "...", "width": 1024, "height": 1024, "references": ["asset_uuid"] },
  "projectId": "uuid|null"
}
```
→ `202 { "taskId": "uuid", "status": "QUEUED", "creditsReserved": 6 }`

`GET /ai/tasks/:id`
```json
{
  "id": "uuid",
  "status": "PROCESSING",
  "progress": 0.45,
  "etaSeconds": 38,
  "credits": { "reserved": 6, "consumed": 0 },
  "output": null,
  "error": null
}
```

---

## 7. Assets

| Método | Rota | Descrição |
|---|---|---|
| POST | `/assets/upload-url` | URL assinada de upload |
| POST | `/assets/:id/confirm` | confirma upload + validação |
| GET | `/assets` | lista com filtros (kind, project, task) |
| GET | `/assets/:id` | metadados + URL assinada |
| DELETE | `/assets/:id` | soft delete |
| GET | `/assets/:id/download` | URL de download |

---

## 8. Personagens

| Método | Rota | Descrição |
|---|---|---|
| POST | `/characters` | cria |
| GET | `/characters` | lista |
| GET | `/characters/:id` | detalhe + refs |
| PATCH | `/characters/:id` | atualiza |
| DELETE | `/characters/:id` | remove |
| POST | `/characters/:id/references` | adiciona referência |
| POST | `/characters/:id/variations` | gera variação |
| GET | `/characters/:id/consistency` | relatório de consistência |

---

## 9. Projetos

| Método | Rota | Descrição |
|---|---|---|
| POST | `/projects` | cria |
| GET | `/projects` | lista |
| GET | `/projects/:id` | detalhe agregado |
| PATCH | `/projects/:id` | atualiza |
| DELETE | `/projects/:id` | arquiva |

---

## 10. Workflows

| Método | Rota | Descrição |
|---|---|---|
| POST | `/workflows` | cria |
| GET | `/workflows` | lista |
| GET | `/workflows/:id` | definição |
| PATCH | `/workflows/:id` | salva nova versão |
| POST | `/workflows/:id/validate` | valida DAG |
| POST | `/workflows/:id/execute` | executa |
| GET | `/workflows/executions/:id` | status da execução |
| GET | `/workflows/executions/:id/nodes` | status por node |
| POST | `/workflows/executions/:id/cancel` | cancela |
| POST | `/workflows/executions/:id/resume` | retoma |

---

## 11. Prompts, templates, notificações

| Método | Rota |
|---|---|
| GET/POST | `/prompts` |
| PATCH/DELETE | `/prompts/:id` |
| GET/POST | `/templates` |
| GET | `/templates/:id` |
| GET | `/notifications` |
| POST | `/notifications/:id/read` |
| POST | `/favorites` |
| DELETE | `/favorites/:entityType/:entityId` |

---

## 12. Admin

| Método | Rota | Descrição |
|---|---|---|
| GET | `/admin/users` | busca/filtro |
| GET | `/admin/users/:id` | detalhe |
| POST | `/admin/users/:id/ban` | banir |
| POST | `/admin/users/:id/unban` | desbanir |
| PATCH | `/admin/users/:id/role` | alterar papel |
| POST | `/admin/credits/grant` | conceder créditos (com motivo) |
| POST | `/admin/credits/revoke` | remover créditos |
| GET | `/admin/tasks` | monitor de fila |
| POST | `/admin/tasks/:id/retry` | reprocessar |
| GET | `/admin/webhooks` | logs |
| GET | `/admin/audit` | trilha de auditoria |
| GET | `/admin/metrics` | KPIs |

Toda rota admin exige MFA e gera `audit_log`.

---

## 13. Webhooks de saída (futuro)

| Evento | Payload |
|---|---|
| `task.completed` | id, output, credits |
| `task.failed` | id, errorCode |
| `credits.low` | saldo, limite |
| `subscription.updated` | status, período |

Assinatura: `X-Signature: t=<ts>,v1=<hmac>`.

---

## 14. Versionamento

- Breaking change → `/api/v2`.
- Campos novos são aditivos e não quebram.
- Depreciação anunciada com 90 dias.
