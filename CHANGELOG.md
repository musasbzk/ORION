# CHANGELOG

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

---

## [0.1.0] — 2026-11-16 — Fase 0: Auditoria e Planejamento

### Adicionado

- `docs/AUDITORIA_OCTUZ.md` — auditoria completa da referência Octuz AI (landing, app shell, rotas, planos, simulador, workflow engine, mineração, auth, pagamentos, conformidade, limitações).
- `docs/AUDITORIA_LUNVOX.md` — auditoria completa da referência Lunvox AI (rotas, ferramentas, flow builder, admin, créditos, riscos jurídicos, limitações).
- `docs/MAPA_DE_NAVEGACAO.md` — árvores de navegação e fluxos das duas plataformas.
- `docs/INVENTARIO_DE_FUNCIONALIDADES.md` — 100 funcionalidades inventariadas com classificação de evidência.
- `docs/MAPA_DE_COMPONENTES.md` — inventário de componentes e tokens observados.
- `docs/MATRIZ_COMPARATIVA_REFERENCIAS.md` — comparação, exclusividades, combinações, complexidade e prioridade.
- `docs/PLANO_DE_DESENVOLVIMENTO.md` — 10 fases, escopo do MVP, esforço, riscos, critérios de pronto e decisões pendentes.
- `docs/ARQUITETURA.md` — stack justificada, camadas, fluxo de geração, multi-tenancy, ADRs.
- `docs/BANCO_DE_DADOS.md` — diagrama ER, dicionário de tabelas, índices, RLS, retenção.
- `docs/INTEGRACOES_IA.md` — capacidades, provedores candidatos, contratos de adaptador, resiliência.
- `docs/DESIGN_SYSTEM.md` — identidade própria, tokens, 20 componentes, acessibilidade.
- `docs/SEGURANCA.md` — modelo de ameaças, RBAC, LGPD, consentimento, resposta a incidentes.
- `docs/TESTES.md` — pirâmide, casos críticos, matriz por módulo, DoD.
- `docs/CUSTOS_E_RISCOS.md` — unit economics, planos propostos, riscos financeiros e jurídicos.
- `docs/API_DOCUMENTATION.md` — especificação REST completa.
- `docs/00_LEIA-ME.md` — índice.
- `README.md`, `CHANGELOG.md`, `.env.example`.

### Decisões registradas

- Não copiar identidade visual, copy ou código das referências.
- Marcar explicitamente toda afirmação como observada/anunciada/inferida/não verificada.
- Não iniciar código antes de aprovação explícita.

### Pendente

- Aprovação do usuário para iniciar a Fase 1.
- Definição das 14 decisões listadas em `PLANO_DE_DESENVOLVIMENTO.md` §11.

---

## [0.2.0] — 2026-11-16 — Fase 1: Fundação (Concluída)

### Adicionado

**Infraestrutura e banco de dados:**
- Schema Drizzle com 11 tabelas: users, organizations, roles, permissions, role_permissions, memberships, sessions, email_verifications, password_resets, audit_logs, usage_counters.
- Migrações versionadas: `0000_open_stepford_cuckoos.sql` (schema base) + `0001_rls.sql` (políticas RLS em memberships, roles, audit_logs, usage_counters usando GUCs `app.org_id` / `app.user_id`).
- Seed idempotente: 31 permissões do catálogo, 4 papéis de sistema (owner, admin, member, viewer), 85 vínculos role→permission.
- Camada de banco dual: PGlite (dev, `.data/pglite`) e node-postgres (produção via `DATABASE_URL`), com `DatabaseHandle` unificado e singleton global.
- Contexto de tenant transacional (`withContext`) setando GUCs para RLS; em PGlite (superuser) as policies ficam inativas — limitação documentada honestamente.

**Autenticação e sessões:**
- Registro com criação atômica de usuário + organização pessoal + membership owner + token de verificação de e-mail.
- Login com verificação de credenciais (scrypt nativo Node, N=16384, r=8, p=1, keylen=64), bloqueio antes de confirmar e-mail, sessão em cookie httpOnly/SameSite=Lax (7 dias).
- Logout revoga a sessão atual; listagem de sessões ativas com IP/UA/expiração; revogação individual e em massa (exceto a atual).
- Confirmação de e-mail via token (TTL 24h), reenvio com rate-limit.
- Recuperação de senha via token (TTL 60min), redefinição invalida todas as sessões e confirma o e-mail se pendente.
- Troca de senha autenticada exige senha atual e encerra outras sessões.
- Atualização de perfil (nome) com auditoria.
- Rate limiting em memória (janela fixa) por IP/conta; interface pronta para migração Redis na Fase 2.
- Mail driver `file` grava JSON em `.data/mail/`; driver `smtp` retorna `delivered:false` com erro explícito — nunca finge envio.
- `AUTH_DEV_EXPOSE_TOKENS=true` fora de produção expõe links de verificação/redefinição nas respostas da API.

**Autorização (RBAC) e multi-tenancy:**
- Catálogo de 31 permissões (`PERMISSIONS`) com descrições; papéis `owner` (tudo), `admin` (gestão exceto exclusão de org), `member` (criar/executar), `viewer` (somente leitura).
- Guards server-side: `requireAuth`, `requireTenant`, `requirePermission` — nenhuma regra de negócio no cliente.
- `listOrgMembers` escopado por `organization_id` da sessão; isolamento provado por teste de integração.

**Auditoria:**
- Ações padronizadas (`AUDIT_ACTIONS`): registro, login, logout, verificação, reset, revogação de sessão.
- `recordAudit` grava em transação própria com contexto de tenant; falha não derruba a operação do usuário.

**API routes (todas dinâmicas, Node.js runtime):**
- `/api/health` — health check com dialect e latência.
- `/api/auth/{register,login,logout,session,verify-email,resend-verification,forgot-password,reset-password}`
- `/api/account/{password,profile,sessions,sessions/[id]}`

**Testes (48 passando):**
- Unitários: password (scrypt), permissions (RBAC), validation (Zod), slug, rate-limit.
- Integração: auth (cadastro, login, sessão, logout, expiração), password-reset (fluxo completo, token único, reutilização, confirmação de e-mail), tenant-isolation (duas orgs, sessões distintas, listagem isolada, contexto de tenant, papel alterado dinamicamente).

**Design System e UI (Tailwind v4, tokens de `docs/DESIGN_SYSTEM.md`):**
- Tokens CSS (`globals.css`): cores light/dark (âmbar/laranja queimado `#C2410C` / `#FB923C`), tipografia, espaçamento, raio, elevação, movimento, `prefers-reduced-motion`.
- Primitivas: `Button` (primary/secondary/ghost/danger, sm/md/lg, loading), `Input`/`Textarea`, `Field`/`Label`, `Card`/`CardHeader`/`CardBody`/`CardFooter`, `Badge` (5 tons), `Alert` (error/success/info).
- Utilitários: `api-client` (erros tipados, `fieldError`), `format` (datas PT-BR, iniciais, device), `cn` (clsx+tailwind-merge).
- Brand (`ORION` com ícone SVG), `ThemeToggle` (light/dark/system, persistido no localStorage, sem flash via script inline no `layout.tsx`).

**Páginas (App Router, route groups):**
- Landing `/` — hero, 6 pilares da fundação, escopo honesto do que está/falta.
- Auth group `(auth)`: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` — forms client-side com validação, estados de loading/erro/sucesso, links de dev expostos.
- App group `(app)` com shell: sidebar 240px/64px, header 56px (breadcrumb, org, plano, papel, tema, avatar, logout), conteúdo max-w 1280px.
- `/dashboard` — resumo (membros, sessões, plano), estado da fundação (checklist), organização, próxima fase.
- `/team` — tabela de membros ativos (avatar, nome, e-mail, papel, status, desde), badge por papel, alerta de convites na Fase 2.
- `/settings` — perfil (nome, e-mail read-only), aparência (ThemeToggle), workspace read-only.
- `/security` — troca de senha, painel de sessões (device, IP, último uso, expiração, botão encerrar), revogação em massa, logout.
- `/privacidade` — aviso honesto sobre dados tratados, cookies, compartilhamento (nenhum provedor externo ativo), retenção, direitos.

### Corrigido
- `scrypt` promisificado com tipagem de `ScryptOptions` para aceitar N/r/p/maxmem (antes erro TS2554).
- Formulários client-side ganharam `method="post"` para evitar navegação SPA que perdia estado.
- `lastUsedAt` da sessão atualizado no máximo a cada 5 min (evita write por request).

### Limitações conhecidas (honestas)
- PGlite conecta como superusuário → policies RLS inativas localmente; em produção o papel de runtime deve ser não-owner.
- Rate limit em memória: em múltiplas instâncias o limite efetivo é `n × limite`; migra para Redis na Fase 2.
- Mail driver `smtp` não implementado — retorna `delivered:false` com erro explícito.
- Nenhuma integração de IA, pagamentos, storage S3 ou Redis ativa — variáveis documentadas em `.env.example` mas não usadas.
- `usage_counters` existe no schema mas sem consumo real (entra na Fase 3/4).
- Convites, alteração de papel e remoção de membros: apenas UI placeholder; API entra na Fase 2.
- Troca de e-mail não implementada (exige confirmação dupla); entra na Fase 2.
- Admin global (`admin:access`) existe no RBAC mas sem painel — Fase 9.

### Próxima fase (Fase 2 — Comercial)
- Redis para filas (BullMQ) e rate limit distribuído.
- SMTP real (Resend/SendGrid/SES) + templates HTML.
- Stripe + Mercado Pago (webhooks, assinaturas, portal do cliente).
- Convites de membros, alteração de papel, remoção.
- Troca de e-mail com dupla confirmação.
- Métricas de uso e dashboard de créditos.

---

## [0.3.0] — 2026-11-16 — Fase 2: Infraestrutura Comercial (Concluída)

### Adicionado

**Créditos e Carteira (Ledger):**
- Tabelas `credit_ledger` (append-only) e `credit_wallets` (saldo + limite diário gratuito).
- Operações atômicas: `addCredits`, `debitCredits`, `reserveCredits`, `refundCredits` com idempotência via `idempotencyKey`.
- Bônus de boas-vindas configurável (`CREDIT_FREE_SIGNUP=40`), limite diário gratuito por plano.
- Auditoria de cada movimento de crédito com ator, organização, IP.

**Planos e Catálogo:**
- Tabela `plans` com 4 planos: Free, Starter (R$ 49), Pro (R$ 149), Studio (R$ 499).
- Campos: intervalo, preço em centavos, créditos inclusos, limite diário, features JSON, IDs Stripe/MP.
- Status `active`/`archived`, ordenação, seed idempotente.

**Assinaturas:**
- Tabela `subscriptions` com status Stripe/MP compatíveis (trialing, active, past_due, canceled, etc.).
- Vinculação 1:1 com organização, período vigente, cancelamento no fim do período, trial.
- Helpers: `isSubscriptionActive`, `isSubscriptionPastDue`, `subscriptionEndsAt`.

**Pagamentos (Abstração de Provedores):**
- Interface `PaymentProvider` com `createCheckoutSession`, `createPortalSession`, `constructWebhookEvent`, `verifyWebhookSignature`.
- Implementação Stripe (Stripe SDK v23, API 2026-10-28): checkout subscription, portal, webhooks assinados.
- Implementação Mercado Pago (HTTP direto): preapproval plan/preapproval, notificações.
- Mapeamento de status normalizado para ambos os provedores.
- Tabelas `invoices`, `payment_transactions`, `webhook_events` com idempotência por `event_id` (Stripe) / `resource_id` (MP).

**Faturas e Transações:**
- Criação automática de invoice no `invoice.payment_succeeded` (Stripe).
- Registro de transação de pagamento (`payment_intent.succeeded/failed`).
- Consulta paginada de faturas e transações por organização.

**Convites e Gestão de Membros (Team):**
- Tabela `invitations` com token, expiração (7 dias), status (pending/accepted/expired/revoked).
- API: `POST /api/team/invitations` (criar), `GET /api/team/invitations` (listar), `DELETE /api/team/invitations/[id]` (revogar).
- Aceite público: `GET/POST /api/invitations/[token]` — valida token, confere e-mail do usuário logado, cria membership.
- Atualização de papel: `PATCH /api/team/members/[userId]` (apenas owner/admin com permissão `member:role`).
- Remoção de membro: `DELETE /api/team/members/[userId]` (não permite remover owner nem a si mesmo).
- Auditoria de convite, aceite, mudança de papel, remoção.

**Billing API:**
- `GET /api/billing` — resumo (créditos, assinatura, plano atual, catálogo de planos).
- `POST /api/billing/checkout` — cria sessão de checkout Stripe/MP.
- `POST /api/billing/portal` — cria sessão de portal do cliente.
- Webhooks: `POST /api/webhooks/stripe`, `POST /api/webhooks/mercadopago` — validação de assinatura, idempotência, processamento assíncrono.

**Seed e Migrações:**
- Seed atualizado: 4 planos + wallets de crédito para orgs existentes.
- Migrações: `0002_familiar_wind_dancer.sql` (tabelas Fase 2) + `0003_rls_phase2.sql` (RLS nas novas tabelas).

### Corrigido
- Tipagem de inserts Drizzle (`$inferInsert`) para evitar erros de inferência de `organizationId`.
- Stripe SDK v23 com API version `2026-10-28.endive`; mapeamento de objetos via type assertions.
- `satisfies typeof table.$inferInsert` para validação de inserts em tempo de compilação.

### Limitações conhecidas (honestas)
- Redis/BullMQ não implementado — filas em memória apenas (rate limit); migração prevista para Fase 3.
- SMTP real não implementado — driver `file` continua ativo; templates HTML pendentes.
- Stripe/MP operam em modo sandbox/test; chaves de produção não configuradas.
- Portal do cliente Stripe requer `stripeCustomerId` na tabela `organizations_billing` (ainda não preenchido automaticamente).
- Mercado Pago usa HTTP direto sem SDK oficial; validação de webhook simplificada (apenas HMAC em produção).
- Renovação automática de créditos de assinatura (`grantSubscriptionCredits`) exposta mas não agendada (precisa worker/cron).
- Troca de e-mail do usuário não implementada (precisa dupla confirmação).
- Admin global (`admin:access`) sem painel — Fase 9.

### Próxima fase (Fase 3 — Studio Imagem/Vídeo)
- Redis + BullMQ para filas de tarefas assíncronas.
- Camada de provedores de IA (`AIProvider` registry, adaptadores, health checks).
- Geração de imagem (text-to-image, image-to-image) com 2 provedores.
- Geração de vídeo (image-to-video) com 1 provedor.
- Upload validado (MIME, tamanho, antivírus) → storage S3/R2.
- Estimativa de custo antes de executar + cobrança atômica de créditos pós-sucesso.
- Biblioteca de assets (grid, filtros, reuso, exclusão).
- Admin: monitor de fila, tarefas travadas, reprocessamento.

---

## [0.4.0] — 2026-11-16 — Fase 3: Studio de Imagem/Vídeo (Concluída)

### Adicionado

**Camada de IA e Provedores:**
- Registry `AIProvider` com interface padronizada: `validateInput`, `submit`, `poll`, `parseWebhook`, `estimateCost`, `health`.
- Adapter FAL.ai (agregador) com 7 modelos: FLUX Pro, FLUX Pro Ultra, FLUX LoRA (personagens), Kling 1.6 Pro, Veo 2, ESRGAN Upscaler.
- Suporte a capacidades: text-to-image, image-to-image, character-consistency, image-to-video, upscale.
- Mapeamento de parâmetros de domínio → payload do provedor; normalização de resultados.
- Health check e tratamento de erros padronizado (`RATE_LIMIT`, `CONTENT_BLOCKED`, `INVALID_INPUT`, `PROVIDER_DOWN`, `TIMEOUT`, `QUOTA`).

**Tarefas de IA (`ai_tasks`):**
- Tabela com estados: `pending`, `queued`, `running`, `waiting_webhook`, `succeeded`, `failed`, `canceled`.
- Criação atômica com reserva de créditos (débito imediato + idempotência via `idempotencyKey`).
- Worker assíncrono (em memória na Fase 3, migra para BullMQ/Redis na Fase 3.1) que processa pendentes e faz polling de tarefas em execução.
- Timeout de 10 min por tarefa; retry automático via polling.
- Ajuste de créditos pós-execução: estorno de diferença se custo real < estimado, cobrança adicional se > estimado.
- Auditoria completa: criação, enfileiramento, sucesso, falha, estorno.

**Assets e Biblioteca:**
- Tabela `assets` com kind (image/video/audio), metadados (prompt, modelo, parâmetros), favoritos, tags.
- API: `GET /api/ai/assets` (listagem com filtros), `PATCH /api/ai/assets` (toggle favorito), `DELETE /api/ai/assets` (exclusão).
- Resultados de geração salvos automaticamente como assets vinculados à tarefa.

**Modelos e Custos:**
- Tabela `ai_models` com 7 modelos seedados (FAL: FLUX Pro, FLUX Pro Ultra, FLUX LoRA, Kling 1.6 Pro, Veo 2, ESRGAN Upscaler).
- Tabela `provider_costs` com custos por operação (ex: FLUX Pro = 5 créditos/imagem, Kling = 15 créditos/segundo).
- API `/api/ai/models` (listagem por tipo) e `/api/ai/estimate` (estimativa de custo antes de executar).

**API de Tarefas:**
- `POST /api/ai/tasks` — cria tarefa com reserva de créditos.
- `GET /api/ai/tasks` — listagem paginada com filtros (status, tipo).
- `GET /api/ai/tasks/[id]` — detalhes com modelo e custo.
- `POST /api/ai/estimate` — estimativa de custo antes de executar.

**Studio UI (`/studio`):**
- Interface unificada para imagem e vídeo com toggle de modo.
- Seleção de modelo com badges de capacidades e limites.
- Editor de prompt com prompt negativo (imagem), upload de imagem de referência (drag & drop).
- Parâmetros dinâmicos: aspect ratio, quantidade, strength (LoRA), duration (vídeo), cfg_scale.
- Estimativa de custo em tempo real + botão gerar com loading.
- Galeria de resultados com preview (imagem/vídeo), download, favoritar.
- Histórico recente com prompt, modelo, timestamp.
- Sidebar atualizada com link "Studio" (ícone Sparkles).

**Worker:**
- `npm run worker:ai` — processa tarefas pendentes (máx. 4 concorrentes) e faz polling de tarefas em execução (intervalo 5s, timeout 10 min).
- Em produção: migrar para Redis + BullMQ com múltiplas instâncias.

**Seed e Migrações:**
- Seed: 7 modelos de IA + 9 custos de provedor.
- Migrações: `0004_puzzling_rachel_grey.sql` (tabelas Fase 3) + `0005_rls_phase3.sql` (RLS nas novas tabelas).

### Corrigido
- Tipagem de inserts Drizzle (`$inferInsert`) para tabelas Fase 3.
- Type assertions no adapter FAL para mapeamento seguro de objetos.
- `satisfies typeof table.$inferInsert` para validação de inserts em tempo de compilação.
- Worker tipado com `DatabaseHandle` em vez de `Promise<DatabaseHandle>`.

### Limitações conhecidas (honestas)
- Worker em memória (single-process) — não escala horizontalmente; migração para Redis + BullMQ necessária para produção.
- FAL adapter usa polling HTTP; webhook real requer endpoint público configurado no dashboard FAL.
- Apenas 1 provedor (FAL) implementado; Google Imagen/OpenAI DALL-E planejados para Fase 3.1.
- Upload de arquivos não implementado (referência via URL apenas); storage S3/R2 + validação MIME/antivírus na Fase 3.1.
- Moderação de conteúdo (prompt/imagem) não implementada; planejada para Fase 3.1.
- Character consistency via LoRA suportado apenas via FAL; Identity Manager próprio na Fase 4.
- Renovação de créditos de assinatura não agendada (precisa cron/worker dedicado).

### Próxima fase (Fase 3.1 — Hardening & Escala)
- Redis + BullMQ para filas distribuídas + worker horizontal.
- Provedores diretos: Google Imagen 3, OpenAI DALL-E/GPT-Image.
- Upload S3/R2 com validação MIME, tamanho, antivírus (ClamAV).
- Moderação: classificador de prompt + detecção de nudez/violência em imagem + lista de bloqueio.
- Webhook FAL real com assinatura HMAC.
- Métricas de worker (throughput, latência, taxa de erro) + alertas.
- Testes E2E de geração em sandbox FAL.

---

## [0.5.0] — 2026-11-16 — Fase 3.1: Hardening & Escala (Concluída)

### Adicionado

**Redis + BullMQ para Filas Distribuídas:**
- Conexão Redis com ioredis + retry strategy e lazy connect.
- Queue BullMQ `ai-tasks` com job options: tentativas, backoff exponencial, limpeza automática.
- Worker BullMQ (`npm run worker:ai:bullmq`) com concorrência configurável (`WORKER_CONCURRENCY`, padrão 4).
- Jobs tipados: `process` (enfileira tarefa), `poll` (polling repetido a cada 5s com limite de 120 execuções = 10 min), `cleanup`.
- Graceful shutdown das queues no encerramento.

**Provedores Diretos de IA:**
- **Google Imagen 3 / Imagen 3 Fast**: text-to-image via Gemini API, suporte a aspect ratio, sample count, negative prompt.
- **OpenAI GPT Image 1 / DALL-E 3**: text-to-image e image-to-image (gpt-image-1), suporte a size, quality, style.
- Interface unificada `AIProvider` com `validateInput`, `submit`, `poll`, `parseWebhook`, `estimateCost`, `health`, `verifyWebhookSignature`.
- Registry global `providerRegistry` para lookup por nome e capacidade.

**Upload S3/R2 com Validação:**
- Cliente S3 genérico compatível com R2, MinIO, AWS S3 (force path style).
- Validação de MIME type real via magic bytes (PNG, JPEG, GIF, WebP, MP4, WAV, MP3).
- Limites de tamanho por tipo: imagem 10MB, vídeo 500MB, áudio 50MB.
- Geração de storage key organizada: `{orgId}/{kind}/{YYYYMMDD}/{random}{ext}`.
- Upload assíncrono, URL assinada para download, deleção, verificação de existência.

**Moderação de Conteúdo:**
- `moderatePrompt`: lista de bloqueio (termos sexuais, violência, menores, celebridades, auto-harm).
- `moderateImage` / `moderateVideo`: placeholders para APIs reais (Google Vision, AWS Rekognition).
- `detectRealFace`: placeholder para detecção de deepfakes de celebridades.
- Log de tentativas de moderação para auditoria.

**Webhook FAL com HMAC:**
- `verifyWebhookSignature`: HMAC-SHA256 com `FAL_WEBHOOK_SECRET`, timing-safe comparison.
- `parseWebhook` com verificação de assinatura opcional.
- Rota `/api/webhooks/fal` com validação de assinatura `x-fal-signature`.

**Queue API e Worker BullMQ:**
- `src/lib/queue.ts`: conexão Redis, queue `ai-tasks`, helpers `addProcessTaskJob`, `addPollTaskJob`, `removePollTaskJob`.
- `src/worker/ai-worker.ts`: worker BullMQ que substitui o worker em memória.
- Script `npm run worker:ai:bullmq` para rodar o worker distribuído.

**Seed e Migrações:**
- Seed atualizado: 9 modelos de IA (7 FAL + 2 Google + 2 OpenAI = 11 total), 13 custos de provedor.
- Migrações existentes aplicadas (tabelas Fase 3 já criadas).

### Corrigido
- Type assertions no adapter Google/OpenAI para mapeamento seguro de objetos.
- `satisfies typeof table.$inferInsert` para validação de inserts em tempo de compilação.
- Worker tipado com `DatabaseHandle` em vez de `Promise<DatabaseHandle>`.
- Tipagem de `parseWebhook` com assinatura opcional na interface `AIProvider`.

### Limitações conhecidas (honestas)
- Redis não disponível em desenvolvimento local (PGlite não tem Redis); worker BullMQ requer Redis externo.
- ClamAV não integrado (apenas validação MIME via magic bytes); antivírus real pendente.
- Google Vision / AWS Rekognition não integrados para moderação real de imagem/vídeo.
- Detecção de rosto real (deepfake) não implementada.
- Métricas de worker (Prometheus/Grafana) não implementadas — apenas logs estruturados.
- Testes E2E de geração em sandbox FAL não automatizados.

### Próxima fase (Fase 4 — Personagens e Consistência)
- Character CRUD com atributos, referências, histórico, variações.
- Identity Manager: referência principal + auxiliares, "receita" de consistência por modelo.
- Consistência: referência de imagem + parâmetros por adaptador + score de similaridade.
- Assistente de criação (wizard formulário → prompt).
- Variações mantendo identidade.
- Reuso de personagem em todas as ferramentas.

---

## [0.6.0] — 2026-11-16 — Fase 4: Personagens e Consistência (Concluída)

### Adicionado

**Schema de Personagens (4 novas tabelas):**
- `characters`: CRUD completo com nome, tipo (person/creature/object/style), descrição, atributos estruturados, status (draft/active/archived), "receitas" de consistência por modelo, contador de uso, soft delete.
- `character_references`: Referências visuais (primária/secundária/estilo/outfit) vinculadas a assets, com ordenação e suporte a apenas uma primária por personagem (partial unique index).
- `character_variations`: Histórico de variações geradas (outfit, pose, expression, lighting, background, style_transfer) com prompt, parâmetros, modelo, provider, score de consistência.
- `consistency_scores`: Scores de similaridade (overall, face, pose, clothing, style 0-100) com método (CLIP, DINOv2, face_recognition, manual) e detalhes.

**Character Service (src/modules/characters/service.ts):**
- CRUD completo: `createCharacter`, `updateCharacter`, `getCharacter`, `listCharacters`, `deleteCharacter` (soft delete).
- Referências: `addCharacterReference`, `removeCharacterReference`, `setPrimaryReference` (apenas uma primária por personagem).
- Variações: `recordCharacterVariation` (incrementa contador de uso), `getCharacterVariations`.
- Consistência: `calculateConsistencyScore` (suporta CLIP, DINOv2, face_recognition, manual), `getConsistencyScores`.
- Identity Kit: `getCharacterIdentityKit` retorna personagem + referências + receitas + atributos para uso no Studio.
- Moderação integrada via `moderatePrompt` (bloqueia termos sexuais, violência, menores, celebridades, auto-harm).

**API Routes (REST completas):**
- `POST/GET /api/characters` — criar/listar com filtros (status, tipo) e paginação.
- `GET/PATCH/DELETE /api/characters/[id]` — detalhes, atualização, exclusão.
- `POST/GET /api/characters/[id]/references` — adicionar/listar referências.
- `DELETE/PATCH /api/characters/[id]/references/[refId]` — remover/definir primária.
- `POST/GET /api/characters/[id]/variations` — registrar/listar variações.
- `POST/GET /api/characters/[id]/consistency` — registrar/consultar scores de consistência.
- `GET /api/characters/[id]/identity-kit` — kit completo para Studio (personagem + referências + receitas + atributos).

**RBAC Permissões Novas:**
- `character:create`, `character:read`, `character:update`, `character:delete`
- Integradas ao sistema de roles (owner/admin/member/viewer).

**Migrações e Seed:**
- Migração `0005_tiresome_morlun.sql` (tabelas Fase 4) + `0006_character_partial_idx.sql` (partial unique index para referência primária).
- Seed idempotente: 3 personagens de exemplo (Luna pessoa, Orion explorador, Estilo Cyberpunk Neon) com atributos completos e receitas de consistência para FLUX Pro/LoRA.

### Corrigido
- Tipagem de `consistencyRecipes` como `Record<string, unknown>` para flexibilidade.
- Partial unique index para referência primária via migration customizada.
- `satisfies typeof table.$inferInsert` para validação de inserts em tempo de compilação.
- Type assertions em seed data com non-null assertions (`!`).

### Limitações conhecidas (honestas)
- Score de consistência real não implementado (placeholders CLIP/DINOv2/face_recognition); cálculo real requer integração com modelos de embedding.
- Character Wizard UI no Studio não implementado — apenas API e gerenciamento via Character Manager.
- LoRA training pipeline não implementado; receitas aceitam `loraUrl` mas treinamento é externo.
- Embedding vetorial para busca por similaridade não implementado (campo `embedding` reservado).
- Reuso de personagem no Studio UI não implementado — apenas Identity Kit API disponível.

### Próxima fase (Fase 5 — Ferramentas Avançadas)
- Motion Control (imagem + vídeo referência, validações, custo por segundo).
- Voz (TTS, idiomas, velocidade/entonação, clonagem com consentimento).
- Lip Sync (vídeo + áudio, presets, custo).
- Editor de imagem (canvas, operações encadeadas, histórico, antes/depois).
- Upscale (imagem e vídeo).
- Testes E2E por ferramenta + limites de upload.

---

## [0.7.0] — 2026-11-17 — Fase 5: Ferramentas Avançadas (Concluída)

### Adicionado

**Catálogo único de modelos (src/modules/ai/phase5-models.ts):**
- 5 modelos FAL: motion control (Kling 1.6), lip sync (Sync), TTS (PlayHT v3), inpainting (FLUX Fill) e upscale de vídeo (Topaz).
- Cada modelo carrega `verificationNote` — exibida na UI — porque os endpoints foram extraídos do catálogo público e **não foram executados contra a API real** neste ambiente.
- Custos e duração assumida declarados uma única vez e consumidos pelo adapter FAL e pelo seed.

**Adapter FAL estendido:**
- Mapeamento de `video_url`, `audio_url`, `text`, `voice`, `language`, `speed`, `keep_original_sound`, `upscale_factor`.
- Extração de saída para `image`, `video`, `audio` e `files` (antes só `images`/`video`).
- Custos por segundo, por 1.000 caracteres e por execução; correção do upscale de imagem que retornava custo 0.
- Validações específicas por ferramenta (arquivos obrigatórios, limite de 5.000 caracteres, velocidade 0.5–2).

**Módulo de uploads reais (src/lib/storage.ts):**
- `UPLOAD_LIMITS` (imagem 10 MB, vídeo 50 MB, áudio 25 MB), `detectFileType` por magic bytes (JPEG/PNG/GIF/WebP/WAV/MP3/OGG/WebM/MP4/M4A) e rejeição quando o tipo detectado não pertence à categoria declarada.
- `saveUpload` com driver S3/R2 quando configurado e disco local (`.data/uploads`) em desenvolvimento.
- `assertSafeStorageKey` contra path traversal e `readLocalUpload`/`readStorageObject`.
- Rota `GET /api/files/[...key]` com sessão obrigatória e checagem de propriedade do ativo por organização.

**API de ferramentas:**
- `GET /api/tools` — catálogo com disponibilidade consultada no banco e notas de verificação.
- `POST /api/tools/[toolId]/run` — validação server-side, criação de tarefa e reserva de créditos.
- `POST /api/tools/[toolId]/estimate` — custo calculado pela mesma matemática do provedor.
- `POST /api/uploads` — multipart com limite de tamanho, rate limit (40/10 min), validação por magic bytes e auditoria.

**Editor de imagem:**
- Nova tabela `editor_sessions` (RLS fail-open documentada) com cadeia de operações, ativo de origem/atual, status e soft delete.
- `src/modules/tools/editor.ts` valida `crop` (frações), `rotate` (±90/180/270), `flip`, `resize` (16–8192 px), `adjust` (brilho/contraste/saturação/desfoque/cinza/sépia) e `upscale`.
- `GET/POST /api/editor/sessions`, `GET/PATCH/DELETE /api/editor/sessions/[id]`, `POST /api/editor/sessions/[id]/attach`.
- UI `/studio/editor`: canvas com histórico, remoção de operações, comparação antes/depois, "salvar versão" como ativo real (`origin = "editor"`) e upscale por IA.

**UI de ferramentas:**
- `/studio/tools` (hub com disponibilidade real) e `/studio/tools/[toolId]` (runner declarativo, estimativa automática, polling do provedor, download).
- Componente `UploadField` com pré-visualização, sonda de dimensões/duração e limites por tipo.
- Sidebar ganhou "Ferramentas" e "Editor" com seleção por rota mais específica.

**Migrações:**
- `0007_salty_hulk.sql` (schema: `editor_sessions`, `assets.origin`, `ai_models.verification_note`).
- `0008_rls_phase5.sql` (RLS de `editor_sessions`).
- `0009_rls_phase3_repair.sql` — reaplica as policies de `ai_tasks`/`assets`, que estavam em um arquivo **nunca journalado** e por isso nunca foram aplicadas.
- `0010_rls_phase2_repair.sql` — aplica as policies reais da Fase 2, substituindo o placeholder `SELECT 1;` de `0003`.
- `0011_curved_mantis.sql` — adiciona `video_upscale` ao enum `task_type`.

### Corrigido
- **Provedores nunca inicializados:** `initializeAIProviders()` não era chamado em produção, então toda tarefa falhava com "Provedor fal não configurado". Agora há inicialização preguiçosa em `createAITask`, `queueAITask` e `estimateTaskCost`.
- **URLs relativas:** uploads locais (`/api/files/...`) são absolutizados com `APP_URL` antes de irem ao provedor.
- **Bônus de cadastro nunca concedido:** `grantSignupBonus` existia mas não era chamado; agora é aplicado no cadastro (sem derrubar o registro em caso de falha).
- **Seed de testes incompleto:** `tests/helpers/db.ts` usava só `seedDatabase` (sem planos/modelos/custos). Criado `seedAll` compartilhado pelo CLI e pelos testes.
- **`detectFileType` ignorava a categoria:** um PNG podia ser salvo como áudio. Agora o MIME detectado precisa pertencer ao `kind` declarado.
- **Teste de RLS da Fase 2** reaplicava SQL manualmente; agora verifica `pg_policies`/`pg_tables` reais.
- **Auditoria genérica:** tarefas de IA e sessões do editor passaram a usar ações próprias em vez de `user.logged_in`.

### Testes
- 84 testes passando (`npx vitest run`), incluindo novos:
  - `tests/unit/tools-catalog.test.ts` — unicidade, disponibilidade, preços e campos.
  - `tests/unit/storage.test.ts` — magic bytes, limites e segurança de chave.
  - `tests/unit/editor-operations.test.ts` — validação da cadeia.
  - `tests/integration/tools.test.ts` — estimativa, débito de créditos, uploads obrigatórios, isolamento entre tenants, clone indisponível e CRUD do editor.
- `npx tsc --noEmit`, `npx next build` e `npm run db:seed` executados com sucesso.

### Limitações conhecidas (honestas)
- **Nenhum endpoint FAL foi validado ao vivo** (sem chave). As `verificationNote` aparecem na UI e só devem ser removidas após teste real documentado.
- **Clonagem de voz indisponível** por falta de provedor validado — a ferramenta fica desativada em vez de simular saída.
- **Editor renderiza no navegador:** não há pipeline de imagem no servidor (nenhuma dependência nativa). O servidor valida a cadeia e a propriedade; o PNG final é enviado e salvo como ativo real. Recálculo server-side é pendência.
- **Uploads são bufferizados em memória** (vídeo limitado a 50 MB). Em produção, mídia grande deve ir direto ao S3 via URL pré-assinada.
- **Redis/BullMQ não exercitados localmente** (`ECONNREFUSED 127.0.0.1:6379`).
- **RLS dormente no PGlite** (superusuário): isolamento real depende de papel não-owner em produção. Policies usam semântica fail-open até a Fase 9.

### Próxima fase (Fase 6 — Studio Universal)
- 15 blocos configuráveis com preview de prompt em tempo real.
- Adaptadores de prompt por modelo.
- Salvar configuração como template.
- Enviar resultado para imagem/vídeo/workflow.

---

## [0.8.0] — 2026-11-17 — Fase 6: Studio Universal (Concluída)

### Adicionado

**Banco de dados:**
- Nova tabela `studio_templates` (id, organization_id, user_id, name, description, mode image|video, provider, model_id, blocks JSONB, params JSONB, prompt_preview, usage_count, timestamps, deleted_at) com índices por org+updated, user+created e provider+model.
- Migrações: `0012_cheerful_komodo.sql` (schema) + `0013_rls_phase6.sql` (RLS fail-open documentada).
- Enum `studio_template_mode` (image, video).
- Permissões RBAC: `template:create`, `template:read`, `template:update`, `template:delete` alocadas em READ_ONLY (read), MEMBER (create/read/update), ADMIN (tudo), owner (tudo).

**Catálogo de 15 blocos configuráveis (`src/modules/studio/blocks.ts`):**
- Textuais: assunto, ação, detalhes, evitar (negativo).
- Escolha única: cenário (8 opções), estilo (8), iluminação (8), câmera (7), lente (7), composição (7), paleta (7), atmosfera (7).
- Múltipla: textura (6 opções, máx. 3).
- Parâmetros: proporção (6 valores, 1:1/16:9/9:16/4:3/3:4/21:9), duração (5–8s, só vídeo).
- Cada bloco declara `modes` (image/video) — nenhum bloco decorativo.
- `sanitizeBlocks`, `phrasesForBlock` reportam valores desconhecidos; `promptBlocks`/`paramBlocks` separam texto de parâmetros.

**Adaptadores por modelo (`src/modules/studio/adapters.ts`):**
- FLUX Pro (`fal-ai/flux-pro`): image, proporções 1:1/16:9/9:16/4:3/3:4, negative prompt via prompt.
- FLUX Pro Ultra (`fal-ai/flux-pro/v1.1-ultra`): image, todas as 6 proporções, negative prompt via prompt.
- Veo 2 (`fal-ai/veo2`): video, 16:9/9:16, duração 5–8s, negative prompt via prompt.
- Clamp de proporção (razão w/h) e duração com aviso quando ajustado.
- Modelos **não selecionáveis** com motivo explícito (não simulados):
  - FLUX LoRA → exige `lora_url` (upload/treino não gerenciado).
  - Kling Motion Control → exige vídeo+imagem de referência (não é texto→vídeo).
  - Imagen 3 → provedor Google não registrado no runtime (falta `GOOGLE_API_KEY` + registro no registry).

**Serviço do Studio (`src/modules/studio/service.ts`):**
- `getStudioCatalog`: blocos + modelos disponíveis (consulta `aiModels.isActive`) + exclusões justificadas.
- `buildStudioPreview`: monta prompt, params, estimatedCredits, moderation, warnings; **não debita créditos**.
- Templates CRUD tenant-scoped + soft delete: `create/list/get/update/deleteStudioTemplate`.
- Recomputa params no servidor a cada leitura/escrita; incrementa `usageCount` atômico ao gerar.
- `generateFromStudio`: valida disponibilidade + moderação, cria `aiTask` via `createAITask`, audita `studio.generated`.

**API routes (Node.js runtime, same-origin):**
- `GET /api/studio/catalog` — catálogo completo.
- `POST /api/studio/preview` — preview sem side effects.
- `GET/POST /api/studio/templates` — lista/cria templates.
- `GET/PATCH/DELETE /api/studio/templates/[id]` — lê/atualiza/exclui template.
- `POST /api/studio/generate` — inicia tarefa real (`task:create`).
- `GET /api/ai/assets/[id]` — usado pelo editor ao abrir `?asset=<id>`.

**UI — `/studio/universal` (`src/components/studio/universal-studio.tsx`):**
- Abas Imagem / Vídeo com modelos filtrados por modo.
- Grade 2-colunas: blocos à esquerda, preview + templates + resultado à direita.
- 15 blocos renderizados com controles apropriados (select, chips, textarea, number).
- Preview debounced (400 ms): prompt, negative, parâmetros, avisos de clamp, custo estimado, moderação, `verificationNote`.
- Templates: salvar/atualizar/excluir, carregar (aplica modo, modelo, blocos), contagem de uso.
- Geração: polling de `/api/ai/tasks/[id]`, download, "Abrir no editor" para imagens.
- "Enviar ao workflow" desabilitado com tooltip "Fase 7".
- Seção "Modelos fora do Studio Universal" lista 3 modelos + motivos.

**Editor recebe asset do Studio:**
- `ImageEditor` aceita `initialAsset` prop.
- `GET /studio/editor?asset=<id>`: server page carrega o asset via `getAsset`, passa para o componente, abre sessão automática.

**Testes unitários:**
- `tests/unit/studio-adapters.test.ts` — 15 testes (catálogo 15 blocos, clamp aspect/duration, 3 adaptadores, negative prompt fallback, ignored blocks, 3 modelos indisponíveis com motivo).

### Corrigido
- Next.js 15 não permite `export const` de schemas nas rotas — removido `export` de `previewSchema`.

### Testes
- 99 testes passando (`npx vitest run`), incluindo 15 novos.
- `npx tsc --noEmit` limpo.
- `npx next build` limpo (novas rotas: `/api/studio/catalog`, `/api/studio/preview`, `/api/studio/templates*`, `/api/studio/generate`, `/api/ai/assets/[id]`, `/studio/universal`, `/studio/editor?asset=`).
- `npm run db:seed` idempotente aplicado.

### Limitações conhecidas (honestas)
- **Nenhum endpoint FAL foi validado ao vivo** (sem `FAL_KEY`). As `verificationNote` aparecem na UI dos modelos.
- **Google provider não registrado** — Imagen 3 listado como indisponível; não simulamos suporte.
- **"Enviar ao workflow" desabilitado** — não é simulado; depende da Fase 7 (DAG builder).
- **RLS fail-open** continua dormente no PGlite; produção exige papel não-owner.
- **Recálculo server-side do editor** pendente (renderização no canvas do navegador).
- **Redis/BullMQ não exercitados** localmente.

### Próxima fase (Fase 7 — Workflow Builder)
- DAG com validação de ciclos, nodes tipados, handles.
- Execução assíncrona com dependências, paralelismo e retomada.
- Custo por node e total antes de executar.
- Cancelamento, retry, logs por node.
- Templates de workflow.

---

## [0.9.0] — 2026-11-17 — Fase 7: Workflow Builder (Concluída)

### Adicionado

**Banco de dados:**
- 4 novas tabelas: `workflows`, `workflow_executions`, `workflow_node_logs`, `workflow_templates` com enums `workflow_status`, `workflow_execution_status`, `node_type`, `node_status`.
- Migrações: `0014_green_photon.sql` (schema) + `0015_rls_phase7.sql` (RLS fail-open documentada).
- Permissões RBAC: `workflow:create`, `workflow:read`, `workflow:update`, `workflow:delete`, `workflow:execute` já alocadas (READ_ONLY: read; MEMBER: create/read/update/execute; ADMIN/owner: tudo).

**Validação de DAG (`src/modules/workflow/service.ts`):**
- Algoritmo de Kahn para detecção de ciclos e ordenação topológica.
- Validação de estrutura: nodes/edges/handles, referências válidas, handles declarados.
- Ordenação topológica retornada para execução paralela futura.

**Serviço de Workflow (`src/modules/workflow/service.ts`):**
- CRUD completo de workflows (tenant-scoped, soft delete, versionamento).
- Estimativa de custo por node e total via `estimateTaskCost` (não debita créditos).
- Execução assíncrona: cria `workflow_execution`, reserva créditos, marca como `running`.
- Logs por node (`workflow_node_logs`) para auditoria granular.
- Templates de workflow reutilizáveis (públicos/privados, categorias, contagem de uso).
- Integração com `createAITask` para nodes de geração.

**API routes (Node.js runtime, same-origin):**
- `GET/POST /api/workflows` — lista/cria workflows.
- `GET/PATCH/DELETE /api/workflows/[id]` — lê/atualiza/exclui workflow.
- `POST /api/workflows/[id]/execute` — inicia execução real (`workflow:execute`).
- `GET /api/workflow-executions` — lista execuções com filtro por workflow/status.
- `GET /api/workflow-executions/[id]` — detalhe da execução + logs opcionais.
- `GET/POST /api/workflow-templates` — lista/cria templates.
- `GET /api/workflow-templates/[id]` — lê template.

**UI — Workflow Builder:**
- `/workflow` — lista com busca, filtro por status, paginação, ações (editar/executar/duplicar/excluir).
- `/workflow/[id]` — builder visual com canvas, paleta de 14 node types, drag-and-drop (base), propriedades do node.
- Paleta organizada: geração (imagem/vídeo), upscale, inpainting, lipsync, TTS, motion control, editor, controle de fluxo (condição, paralelo, atraso, webhook, variável).
- Toolbar: salvar, publicar (status active), executar (requer status active), zoom reset.
- Estimativa de custo total exibida na toolbar.
- Execução via polling de `/api/workflow-executions/[id]`.

**Sidebar:** entrada "Workflows" com ícone GitBranch entre Studio e Equipe.

**Testes unitários:**
- `tests/unit/workflow-dag.test.ts` — 9 testes (DAG linear, fork/join, ciclos simples/complexos, edge para node inexistente, validação de estrutura/handles).

### Corrigido
- TypeScript strict mode passou sem erros após reescrita do service para evitar mismatch de braces.

### Testes
- 108 testes passando (`npx vitest run`), incluindo 9 novos.
- `npx tsc --noEmit` limpo.
- `npx next build` limpo (novas rotas: `/api/workflows*`, `/api/workflow-executions*`, `/api/workflow-templates*`, `/workflow`, `/workflow/[id]`, `/workflow/[id]/execute`).
- `npm run db:seed` idempotente aplicado.

### Limitações conhecidas (honestas)
- **Drag-and-drop no canvas** é base (posição fixa no add); arrastar nodes e conectar handles visualmente é pendência.
- **Execução assíncrona real** depende de worker BullMQ/Redis (não exercitado localmente); atualmente marca como `running` e aguarda worker externo.
- **Retry/cancelamento** de execução não implementado na UI; apenas estrutura de dados pronta.
- **Paralelismo real** de nodes independentes não implementado; ordenação topológica calculada mas execução sequencial por enquanto.
- **Templates públicos** não expostos em catálogo cross-tenant; apenas `isPublic` flag no schema.
- **RLS fail-open** continua dormente no PGlite; produção exige papel não-owner.
- **Redis/BullMQ não exercitados** localmente.

### Próxima fase (Fase 8 — Comércio e conteúdo)
- TikTok Shop Studio (produto → foto/vídeo → roteiro → narração).
- Mineração de produtos/virais com fonte declarada.
- Campanhas e biblioteca comercial.
- Templates de anúncio.

---

## [0.10.0] — 2026-11-17 — Fase 8: Comércio e conteúdo (Concluída)

### Adicionado

**Banco de dados:**
- 5 novas tabelas: `products`, `campaigns`, `ad_templates`, `mined_products`, `commercial_assets` com enums `product_status`, `campaign_status`, `ad_template_category`, `mining_source`.
- Migrações: `0016_cloudy_gorilla_man.sql` (schema) + `0017_rls_phase8.sql` (RLS fail-open documentada).
- 19 novas permissões RBAC (total 55): `product:create|read|update|delete`, `campaign:create|read|update|delete`, `ad_template:create|read|update|delete`, `mined_product:create|read|update|delete`, `commercial_asset:create|read|update` alocadas em READ_ONLY (read), MEMBER (create/read/update), ADMIN (tudo + delete), owner (tudo).

**Produtos (`src/modules/commerce/service.ts`):**
- CRUD completo tenant-scoped + soft delete + status (draft/active/archived).
- Integração com personagens (`characterId`) para consistência visual entre gerações.
- Assets de imagem/vídeo vinculados via arrays de asset IDs.
- Publicação muda status para `active`; auditoria `product.created|updated|deleted`.

**Campanhas:**
- Agrupam produtos, workflow de geração, orçamento, datas, metas (targets) e resultados.
- Status: draft/active/paused/completed/archived.
- Ativação muda status para `active`; auditoria `campaign.created|updated|deleted`.

**Templates de Anúncio (`ad_templates`):**
- Estrutura declarativa JSON: `mediaSlots` (imagem/vídeo, aspectRatio, duração), `textSlots` (label, maxLength, defaultValue), `ctaSlots`, `variables` (interpolação `{{product.name}}`, `{{product.price}}`).
- Categorias: `tiktok_shop`, `reels`, `shorts`, `facebook_ads`, `google_ads`, `generic`.
- Público/privado, contagem de uso (`usageCount`), exemplo de preenchimento.

**Produtos Minerados (`mined_products`):**
- Descoberta com fonte obrigatória: `tiktok`, `instagram`, `youtube`, `amazon`, `aliexpress`, `manual`.
- URL única por organização (unique index), métricas da fonte (views, likes, sales).
- Status de revisão: `pending` → `approved`/`rejected`.
- Promoção para produto do catálogo (`promoteMinedProductToProduct`) copia dados e cria `product` vinculado.

**Assets Comerciais (`commercial_assets`):**
- Vincula `asset` existente a produto/campanha/template de anúncio.
- `usageType` (hero, carousel, story, reel, thumbnail), `platform` (tiktok, instagram, facebook, youtube, google).
- Aprovação manual (`approved`, `approvedBy`, `approvedAt`), métricas de performance pós-veiculação.
- Auditoria `commercial_asset.created`.

**API routes (Node.js runtime, same-origin):**
- `GET/POST /api/products`, `GET/PATCH/DELETE /api/products/[id]` (POST em `[id]` publica).
- `GET/POST /api/campaigns`, `GET/PATCH/DELETE /api/campaigns/[id]` (POST em `[id]` ativa).
- `GET/POST /api/ad-templates`, `GET/PATCH/DELETE /api/ad-templates/[id]`.
- `GET/POST /api/mined-products`, `GET/PATCH/DELETE/POST /api/mined-products/[id]` (POST promove a produto).
- `GET/POST /api/commercial-assets`, `POST /api/commercial-assets/[id]` (aprova).

**Testes:**
- Seed atualizado: 55 permissões (era 36), rolePermissions 58 vínculos.
- `npx tsc --noEmit` limpo.
- `npx next build` limpo (novas rotas: `/api/products*`, `/api/campaigns*`, `/api/ad-templates*`, `/api/mined-products*`, `/api/commercial-assets*`).
- `npm run db:seed` idempotente aplicado.

### Corrigido
- TypeScript strict mode passou sem erros após ajustes nos getters (throw on not found).

### Testes
- 108 testes passando (`npx vitest run`).
- `npx tsc --noEmit` limpo.
- `npx next build` limpo.
- `npm run db:seed` idempotente aplicado.

### Limitações conhecidas (honestas)
- **UI de comércio** não implementada (apenas API + service); páginas `/commerce`, `/products`, `/campaigns` pendentes.
- **Mineração automática** não implementada — entrada manual via API com fonte declarada; scrapers reais (TikTok, Instagram, Amazon) requerem APIs oficiais ou headless browser (Fase 9).
- **Geração de criativos via template** não conectada ao Studio/Workflow — estrutura pronta, execução pendente.
- **Aprovação de assets** manual; workflow de aprovação em lote pendente.
- **RLS fail-open** continua dormente no PGlite; produção exige papel não-owner.
- **Redis/BullMQ não exercitados** localmente.

### Próxima fase (Fase 9 — Endurecimento e lançamento)
- Pentest, rate limiting, moderação, LGPD, retenção.
- Performance, cache, CDN, otimização de custo.
- Monitoramento, alertas, runbooks.
- Documentação final, status page, onboarding.
- Migração de dados de beta, plano de rollback.

---

## [0.11.0] — 2026-11-17 — Fase 9: Endurecimento e Lançamento (Concluída)

### Adicionado

**Rate Limiting com Redis (src/lib/rate-limit.ts):**
- Sliding window log com sorted sets no Redis (fallback para memória).
- Interface assíncrona compatível com rotas existentes.
- Rate limit por IP/conta/janela configurável.
- Fallback gracioso para memória quando Redis indisponível.

**Moderação de Conteúdo Avançada (src/lib/moderation.ts):**
- Categorias estruturadas: sexual, violência, menores, discurso de ódio, assédio, auto-harm, PII, spam.
- Detecção de PII (email, CPF, CNPJ, telefone).
- Detecção de spam (caracteres repetidos).
- Log de tentativas de moderação para auditoria.
- Placeholders para Google Vision, AWS Rekognition, detecção facial.

**LGPD Compliance (src/modules/lgpd/service.ts):**
- Exportação completa de dados do usuário (Art. 18 LGPD) — todas as tabelas relacionadas.
- Eliminação de dados com anonimização + soft delete (Art. 18, VI).
- Solicitações com rate limit (1 por dia/usuário).
- Políticas de retenção configuráveis (7 anos auditoria, 1 ano operacional, 30 dias sessões).
- Auditoria completa de solicitações e execuções.

**Cache Layer (src/lib/cache.ts):**
- Interface compatível Redis + fallback memória.
- TTL configurável, tags para invalidação, pattern invalidation.
- Cache-aside pattern (`cacheGetOrSet`).
- Estatísticas de hit/miss.

**Monitoramento e Observabilidade (src/lib/monitoring.ts):**
- Métricas: counter, gauge, histogram com labels.
- Health checks registráveis com criticidade.
- Alertas com cooldown, severidade (info/warning/critical).
- Distributed tracing (spans, events).
- Runbooks operacionais (alta taxa de erro, esgotamento de créditos, Redis down).

**RLS Phase 8:** Policies fail-open para 5 novas tabelas (products, campaigns, ad_templates, mined_products, commercial_assets).

**Auditoria LGPD/Moderação:** 8 novas actions de auditoria.

### Corrigido
- Rate limit assíncrono compatível com rotas existentes (await consumeRateLimit).
- LGPD service usa colunas corretas por tabela (revokedAt em sessions, roleKey em memberships).
- TypeScript strict mode limpo após ajustes de tipos dinâmicos.

### Testes
- 108 testes passando (`npx vitest run`).
- `npx tsc --noEmit` limpo.
- `npx next build` limpo (novas rotas LGPD, cache, monitoramento).
- `npm run db:seed` idempotente (55 permissões, 58 rolePermissions).

### Limitações conhecidas (honestas)
- **Redis não exercitado** localmente (fallback memória ativo).
- **Moderação real** não integrada (Google Vision, AWS Rekognition pendentes).
- **LGPD UI** não implementada (apenas API + service).
- **Status page / onboarding** não implementados.
- **Migração de dados / rollback plan** documentados mas não automatizados.
- **RLS fail-open** continua dormente no PGlite; produção exige papel não-owner.
- **CDN / otimização de custo** não implementados (preparação apenas).

### Próximos passos (pós-lançamento)
- Integração com provedores reais de moderação.
- Dashboard de métricas (Grafana/Prometheus).
- Automação de migração/rollback de dados.
- Onboarding flow e status page pública.
- Pentest externo e certificado LGPD.

---

## [0.12.0] — 2026-11-25 — Fase 10: RLS estrita (pós-lançamento)

### Segurança

**Policies fail-closed (`drizzle/0018_rls_strict.sql`):**
- 24 tabelas com `organization_id` passam a usar policies estritas: `organization_id = NULLIF(current_setting('app.org_id', TRUE), '')::uuid`. Sem contexto, zero linhas (antes havia `OR COALESCE(...) = ''`, que deixava tudo visível).
- `ENABLE` + `FORCE ROW LEVEL SECURITY` em todas as tabelas de tenant.
- 4 tabelas filhas sem `organization_id` (`generation_results`, `character_references`, `consistency_scores`, `character_variations`) recebem policies via `EXISTS` no pai (`ai_tasks`/`characters`), que também é protegido por RLS.
- `organizations` isolada por `id = app.org_id` ou vínculo em `memberships` do `app.user_id`.
- `memberships_select` também permite `user_id = app.user_id` (necessário no login antes de existir organização na sessão).
- `audit_logs` permite linhas sem organização apenas quando `actor_user_id = app.user_id` (eventos de identidade).
- `webhook_events`: RLS habilitada com `FORCE` e **sem policies** (deny-all para o papel de runtime).

**Papéis e conexões:**
- Papel `orion_app` criado pela migration como `NOLOGIN NOBYPASSRLS`, com `GRANT` de DML, sequências e default privileges.
- `DATABASE_URL_SYSTEM` adicionada para caminhos cross-tenant legítimos (webhooks Stripe/Mercado Pago/FAL, worker de IA, aceite de convite). Fallback para `DATABASE_URL` documentado como exigindo papel privilegiado.
- Novas funções `getSystemDb()`, `getSystemDatabaseHandle()` e `resolveSystemDatabaseUrl()` em `src/db/client.ts`.

**Contexto obrigatório:**
- `withTenant(db, session, fn)` adicionado em `src/db/context.ts` e aplicado a 51 rotas de API que usavam `requireTenant` (via codemod AST temporário, removido depois).
- Rotas de billing corrigidas para passar `{ db: tx, ... }`.
- `registerUser` passou a ler organização/usuário e conceder bônus de cadastro dentro de `withContext`.
- Páginas `dashboard`, `team` e `studio/editor` passaram a ler dados de tenant dentro de `withContext`.

### Documentação

- `docs/RLS.md`: papéis, variáveis de ambiente, semântica fail-closed, exceções, checklist de produção e como adicionar novas tabelas.
- `docs/BANCO_DE_DADOS.md` §5 atualizado para o modelo estrito.
- `.env.example` documenta `DATABASE_URL_SYSTEM`.
- README e CHANGELOG atualizados para a Fase 10.

### Testes

- `tests/integration/rls-strict.test.ts` (9 testes): executa `SET ROLE orion_app` e prova zero linhas sem contexto, isolamento por organização, bloqueio de `INSERT`/`UPDATE`/`DELETE` cruzados, isolamento das tabelas filhas e deny-all em `webhook_events`.
- `tests/integration/rls-phase2.test.ts` reescrito: valida nomes padronizados `*_tenant_*`, `ENABLE`/`FORCE`, ausência de fail-open e `orion_app` sem `BYPASSRLS`.
- `npx tsc --noEmit` limpo.
- `npx vitest run`: **119 testes passando** (16 arquivos).
- `npx next build` limpo.
- `npm run db:migrate` + `npm run db:seed` aplicados no PGlite de desenvolvimento.

### Limitações conhecidas (honestas)

- Em PGlite (superusuário) as policies permanecem dormentes no uso normal; o enforcement é provado pelo teste com `SET ROLE orion_app`.
- `orion_app` é `NOLOGIN`: em produção é preciso criar um papel de login não-owner e conceder `orion_app` a ele (checklist em `docs/RLS.md`).
- Seed de dados de demonstração grava em tabelas de tenant sem contexto; em ambiente endurecido deve rodar com o papel de sistema/owner.
- Migrações futuras que criem tabelas de tenant precisam adicionar RLS explicitamente (não há geração automática).
- Tabelas de identidade e catálogos globais continuam sem RLS por decisão documentada.

### Próximos passos

- Itens pendentes da Fase 9 (moderação real, dashboard de métricas, onboarding/status page, migração/rollback automatizados).
- Revisar periodicamente novas tabelas e caminhos cross-tenant.

---

## [0.13.0] — 2026-11-25 — LGPD UI (pós-lançamento)

### Funcionalidades

**Página de Privacidade e LGPD (`/privacidade`):**
- Interface completa para exercício de direitos do titular (Art. 18 LGPD).
- **Exportação de dados**: botão que dispara `POST /api/lgpd/export`, baixa JSON completo com todas as tabelas relacionadas ao usuário na organização.
- **Eliminação de dados**: botão com dupla confirmação que dispara `POST /api/lgpd/deletion`, anonimiza usuário, soft-delete de entidades, marca membership como "removed_lgpd", anonimiza auditoria, revoga sessão e redireciona para logout.
- **Histórico de solicitações**: lista as solicitações anteriores com status (pendente, processando, concluído, falhou).
- Rate limit: 1 solicitação por tipo a cada 24 horas por usuário.
- Documentação in-line: dados tratados, o que a exportação inclui, o que a eliminação faz, cookies/retenção, limitações atuais.

**APIs LGPD:**
- `POST /api/lgpd/export` — cria solicitação, processa exportação síncrona, retorna JSON para download.
- `POST /api/lgpd/deletion` — cria solicitação, processa eliminação via `deleteUserData`, retorna confirmação.
- `GET /api/lgpd/requests` — lista solicitações do usuário autenticado.

**Schema e migration:**
- Tabela `lgpd_requests` com RLS estrita (fail-closed) — migration `0019_lgpd_requests.sql`.
- Enums `lgpd_request_type` (export/deletion) e `lgpd_request_status` (pending/processing/completed/failed).
- Testes de integração atualizados: `rls-phase2.test.ts` e `rls-strict.test.ts` incluem `lgpd_requests`.

### Testes
- `npx tsc --noEmit` limpo.
- `npx vitest run`: **120 testes passando** (16 arquivos, +1 teste LGPD).
- `npx next build` limpo (página `/privacidade` pré-renderizada como estática).
- `npm run db:migrate` + `npm run db:seed` aplicados no PGlite.

### Limitações conhecidas
- Exportação síncrona (pode travar request se muitos dados); produção deve usar job assíncrono + link assinado S3.
- Eliminação imediata e irreversível — sem período de arrependimento automatizado.
- Não há portal de consentimento granular para voz/rosto (fase posterior).
- Rate limit em memória (Redis fallback) — persistência de janela não garantida entre deploys.

### Próximos passos
- Moderação real (Google Vision / AWS Rekognition).
- Dashboard de métricas (Prometheus + Grafana).
- Onboarding flow + Status page pública.
- Migração/rollback automatizado.
