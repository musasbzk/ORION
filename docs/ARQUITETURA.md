# ARQUITETURA

> Proposta técnica para a plataforma `ORION`. Cada escolha tem justificativa e alternativa. Nada aqui foi implementado.

---

## 1. Visão em camadas

```
┌──────────────────────────────────────────────────────────────┐
│  CLIENTE (Next.js App Router / React / TS / Tailwind)        │
│  Dashboard · Studio · Personagens · Workflows · Admin        │
└───────────────┬──────────────────────────────────────────────┘
                │ HTTPS (REST/Server Actions)
┌───────────────▼──────────────────────────────────────────────┐
│  API / BFF (Next.js Route Handlers)                          │
│  Auth · Autorização · Validação · Orquestração · Rate limit  │
└───┬───────────┬──────────────┬───────────────┬───────────────┘
    │           │              │               │
┌───▼────┐ ┌────▼─────┐ ┌──────▼──────┐ ┌──────▼──────────┐
│Postgres│ │  Redis   │ │  Storage S3 │ │  Fila (BullMQ)  │
│ + RLS  │ │ cache/   │ │  assets     │ │  jobs/tarefas   │
│        │ │ rate     │ │             │ │                 │
└────────┘ └──────────┘ └─────────────┘ └──────┬──────────┘
                                               │
                                    ┌──────────▼───────────┐
                                    │   WORKERS            │
                                    │ imagem · vídeo ·     │
                                    │ áudio · workflow     │
                                    └──────────┬───────────┘
                                               │
                              ┌────────────────▼─────────────────┐
                              │  AI INTEGRATION LAYER            │
                              │  AIProvider por capacidade       │
                              │  adaptadores + registry + health │
                              └────────────────┬─────────────────┘
                                               │
              ┌────────────────────────────────┼─────────────────────────┐
        ┌─────▼─────┐   ┌─────────────┐  ┌────▼──────┐  ┌──────────────┐
        │ Provedor A│   │ Provedor B  │  │ Provedor C│  │ Gateway Pgto │
        └───────────┘   └─────────────┘  └───────────┘  └──────────────┘
```

**Princípio:** a UI nunca fala com provedor de IA. A UI fala com a nossa API; a API cria tarefa; o worker chama o adaptador; o resultado volta por webhook/polling.

---

## 2. Stack recomendada

### 2.1 Frontend

| Tecnologia | Escolha | Justificativa | Alternativa |
|---|---|---|---|
| Framework | **Next.js (App Router)** | SSR para marketing/SEO, Server Actions, route handlers no mesmo deploy | Remix, Astro (só marketing) |
| Linguagem | **TypeScript strict** | Contratos e refactor seguros | JS (não recomendado) |
| UI | **React 19** | Ecossistema, React Flow, Radix | Vue/Svelte (custo de ecossistema) |
| Estilo | **Tailwind + tokens CSS** | Consistência e velocidade | CSS-in-JS (runtime cost) |
| Componentes | **Radix UI (headless) + camada própria** | Acessibilidade sem lock-in visual | shadcn copiado (vira dívida) |
| Canvas de workflow | **React Flow (@xyflow)** | Padrão de fato, customizável | Rete.js, build próprio |
| Estado servidor | **TanStack Query** | Cache, retry, invalidação | SWR |
| Formulários | **React Hook Form + Zod** | Validação compartilhada client/server | Formik |
| Tabelas admin | **TanStack Table** | Filtros, virtualização | build próprio |

### 2.2 Backend

| Tecnologia | Escolha | Justificativa | Alternativa |
|---|---|---|---|
| Runtime | **Node.js 22 + TypeScript** | Mesma linguagem, contrato compartilhado | Go (performance, custo de equipe) |
| API | **Route Handlers (REST) + Server Actions** | Simples, tipado, deploy único | tRPC, GraphQL (overhead no MVP) |
| Validação | **Zod** | Schema único reutilizado | Yup, io-ts |
| ORM | **Drizzle** | SQL explícito, migrations legíveis, bom com RLS | Prisma (mais mágico, pior em RLS) |
| Banco | **PostgreSQL 16** | JSONB, constraints, RLS, janelas | MySQL (menos recursos) |
| Cache/fila | **Redis + BullMQ** | Retry, backoff, delayed jobs, repeatable | Postgres queue (mais simples, menos robusto) |
| Storage | **S3-compatível (R2/S3)** | URLs assinadas, lifecycle, CDN | disco local (não escala) |
| Auth | **Provedor gerenciado (ex.: Better Auth/Auth.js + provider)** | Menos superfície de erro | auth próprio (risco alto) |

### 2.3 Infra

| Item | Escolha | Nota |
|---|---|---|
| Deploy app | Vercel / Fly.io / Railway | Vercel simplifica Next; Fly dá controle |
| Workers | Container separado (Fly/Railway/Render) | **não** rodar worker na função serverless |
| Observabilidade | OpenTelemetry + Sentry + logs JSON | rastrear `task_id` ponta a ponta |
| CI/CD | GitHub Actions | lint, typecheck, test, migrate, deploy |
| Feature flags | tabela própria ou serviço | permite rollout por ferramenta |

---

## 3. Estrutura de pastas proposta

```
src/
├── app/                          # rotas Next (App Router)
│   ├── (marketing)/              # landing, pricing, legal
│   ├── (auth)/                   # login, cadastro, reset
│   ├── (app)/                    # área autenticada
│   │   ├── dashboard/
│   │   ├── studio/
│   │   ├── characters/
│   │   ├── motion/
│   │   ├── audio/
│   │   ├── image-editor/
│   │   ├── video/
│   │   ├── tiktok-shop/
│   │   ├── workflows/
│   │   ├── prompts/
│   │   ├── templates/
│   │   ├── projects/
│   │   ├── credits/
│   │   ├── billing/
│   │   └── settings/
│   ├── (admin)/admin/
│   └── api/                      # route handlers
├── modules/                      # domínio (regra de negócio pura)
│   ├── auth/
│   ├── organizations/
│   ├── credits/
│   ├── billing/
│   ├── ai/
│   ├── tasks/
│   ├── assets/
│   ├── characters/
│   ├── workflows/
│   ├── projects/
│   ├── prompts/
│   ├── moderation/
│   └── notifications/
├── services/                     # integrações externas
│   ├── ai/providers/             # adaptadores
│   ├── payments/
│   ├── storage/
│   └── email/
├── workers/                      # processos assíncronos
│   ├── image/
│   ├── video/
│   ├── audio/
│   └── workflows/
├── components/                   # design system + UI
│   ├── ui/                       # primitivos
│   ├── patterns/                 # composições
│   └── layouts/
├── lib/                          # utilidades, erros, logger, ids
├── hooks/
├── types/
├── config/                       # constantes, planos, modelos
└── db/
    ├── schema/
    ├── migrations/
    └── queries/
tests/
├── unit/
├── integration/
└── e2e/
docs/
```

**Regra de dependência:** `app → modules → db/lib`. `services` só é importado por `modules`/`workers`. `components` nunca importa `db`.

---

## 4. Camada de integração de IA

### 4.1 Contratos

```ts
// Conceito — não é código final
interface AIProvider {
  id: string;
  capabilities: Capability[];
  health(): Promise<'ok' | 'degraded' | 'down'>;
}

interface ImageProvider extends AIProvider {
  generate(input: ImageGenerateInput): Promise<TaskHandle>;
  edit(input: ImageEditInput): Promise<TaskHandle>;
}

interface VideoProvider extends AIProvider {
  imageToVideo(input: ImageToVideoInput): Promise<TaskHandle>;
}

interface AudioProvider extends AIProvider {
  tts(input: TtsInput): Promise<TaskHandle>;
}

interface MotionProvider extends AIProvider {
  transfer(input: MotionInput): Promise<TaskHandle>;
}

interface TaskHandle {
  externalId: string;
  estimatedCostCredits: number;
  pollAfterMs?: number;
}
```

**Regras:**
1. Cada adaptador declara **capacidades e limites reais** (duração máxima, resoluções, formatos, nº de referências).
2. A UI monta os controles a partir do **schema do adaptador**, não de um formulário fixo.
3. Custo é calculado por uma função pura `estimateCost(model, params)`.
4. Nenhum adaptador pode ser usado sem `health()` e sem teste de contrato.

### 4.2 Resultado de tarefa

```
PENDING → QUEUED → PROCESSING → COMPLETED
                             ↘ FAILED
                             ↘ CANCELLED
```
Com `attempts`, `next_retry_at`, `timeout_at`, `heartbeat_at`, `error_code`, `error_message`.

### 4.3 Webhook vs polling

| Modo | Quando usar |
|---|---|
| Webhook | Provedor oferece e assina origem (preferido) |
| Polling | Provedor sem webhook; intervalo configurável por modelo |
| Híbrido | Webhook como gatilho + polling de segurança (reconciliação) |

Reconciliação obrigatória: job periódico varre tarefas `PROCESSING` sem atualização há N minutos.

---

## 5. Execução de workflows

```
WorkflowDefinition (DAG)
  └── Execution
        ├── NodeRun (por node)
        │     ├── inputs resolvidos
        │     ├── status
        │     └── outputs
        └── ExecutionEvent (log append-only)
```

- Validação de DAG na publicação (ciclos, nodes órfãos, tipos incompatíveis).
- Execução: ordenação topológica, paralelismo por nível, fan-out limitado.
- Cada node cria uma `ai_task` (reutiliza a mesma infraestrutura).
- **Retomada:** persistir `node_run` concluído; ao retomar, pular o que já tem output válido.
- **Cancelamento:** marca `CANCELLED`, tenta cancelar no provedor quando suportado, estorna créditos não consumidos.
- **Custo:** soma dos nodes + margem; reserva antes, liquida depois.

---

## 6. Multi-tenancy

Modelo escolhido: **shared database + `organization_id` + Row Level Security**.

| Alternativa | Prós | Contras |
|---|---|---|
| DB por tenant | isolamento máximo | custo e operação inviáveis no início |
| Schema por tenant | meio-termo | migrations complexas |
| **Shared + RLS** | simples, barato, testável | exige disciplina absoluta |

**Regras:**
- Toda tabela de domínio tem `organization_id NOT NULL`.
- Toda query passa por repositório que injeta o tenant da sessão.
- RLS habilitado + policy `organization_id = current_setting('app.org_id')`.
- Teste automatizado que tenta acessar recurso de outro tenant e **deve falhar**.

---

## 7. Fluxo de uma geração (ponta a ponta)

```
1. Usuário configura e clica "Gerar"
2. POST /api/ai/tasks
   ├── valida auth + tenant
   ├── valida schema (Zod)
   ├── modera prompt/entrada
   ├── calcula custo (estimateCost)
   ├── reserva créditos (transação atômica + idempotency key)
   └── cria ai_task (QUEUED) + enfileira job
3. Worker
   ├── marca PROCESSING + heartbeat
   ├── chama adaptador
   ├── recebe externalId
   ├── aguarda webhook ou faz polling
   └── baixa resultado → storage → cria asset
4. Finalização (transação)
   ├── consome créditos reservados (ou estorna em falha)
   ├── grava credit_transaction
   ├── atualiza ai_task = COMPLETED
   └── notifica usuário
5. UI
   ├── SSE/polling de status
   └── exibe preview + download + custo real
```

**Ponto crítico:** reserva e liquidação são **duas transações** separadas; a reserva evita saldo negativo concorrente, a liquidação evita cobrar o que falhou.

---

## 8. Decisões arquiteturais (ADRs iniciais)

| ADR | Decisão | Status |
|---|---|---|
| ADR-001 | Next.js full-stack em vez de SPA + API separada | proposto |
| ADR-002 | Postgres + RLS para multi-tenant | proposto |
| ADR-003 | Ledger de créditos append-only com reserva/liquidação | proposto |
| ADR-004 | Camada de adaptadores por capacidade | proposto |
| ADR-005 | Fila dedicada (Redis/BullMQ), worker fora do serverless | proposto |
| ADR-006 | React Flow para o builder | proposto |
| ADR-007 | Custo estimado no servidor, nunca no cliente | proposto |

---

## 9. O que evitamos conscientemente

| Evitado | Motivo |
|---|---|
| Microserviços | complexidade operacional sem escala que justifique |
| GraphQL | overhead de schema e cache no MVP |
| Lógica de crédito no cliente | fraude |
| Chave de IA no browser | vazamento |
| Um único provedor de IA | risco de preço/disponibilidade |
| SPA sem SSR no marketing | SEO e LCP |
| Admin acoplado ao app | risco e manutenção |
| "Monólito de arquivo único" | manutenção impossível |

---

## 10. Escalabilidade — o que muda quando crescer

| Sintoma | Ação |
|---|---|
| Fila longa em vídeo | workers dedicados por capacidade + prioridade por plano |
| Banco lento | read replicas para dashboard/admin, índices por `org_id + created_at` |
| Storage caro | lifecycle (glacier para antigos), transcode sob demanda |
| Custo de IA alto | cache de resultado por hash de parâmetros + negociação por volume |
| Muitos tenants | particionamento por `organization_id` |
| Latência de polling | migrar para webhook + SSE |
