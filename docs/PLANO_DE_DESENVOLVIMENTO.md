# PLANO DE DESENVOLVIMENTO

> **Status:** aguardando aprovação. Nenhuma linha de código de produto foi escrita.
> **Nome de trabalho:** `ORION` (codinome; branding é decisão sua — ver §11).

---

## 1. Princípios de execução

1. **Fase 0 é irreversível na direção:** auditoria → arquitetura → aprovação → só então código.
2. Cada fase termina com relatório e **nova aprovação**.
3. Nada entra em produção sem teste automatizado do caminho crítico.
4. Nenhuma integração de IA é implementada antes de validar a API oficial do provedor.
5. Preferir **1 caminho vertical completo** por fase a 10 telas pela metade.
6. Toda decisão relevante registrada em `docs/decisoes/ADR-XXXX.md`.

---

## 2. Escopo do MVP (Fase 1 + 2 + 3 enxutas)

### Entra no MVP
- Cadastro/login (e-mail + Google), verificação de e-mail, recuperação de senha.
- Organização + membros + roles (owner/admin/member).
- Dashboard com saldo, consumo, gerações recentes.
- Design System com tema claro/escuro.
- **Créditos** com ledger atômico e idempotente.
- **1 plano gratuito** (créditos iniciais, marca d'água, limite diário) + 3 planos pagos.
- Assinatura mensal + pacote de crédito avulso, via **1 gateway** (Stripe **ou** Mercado Pago — decisão §11).
- Geração de **imagem** (texto→imagem e imagem→imagem) com **2 provedores**.
- Geração de **vídeo** (imagem→vídeo) com **1 provedor**.
- Biblioteca de assets + histórico.
- Admin mínimo: usuários, créditos, gerações, planos, logs.
- Fila assíncrona com estados e retry.

### Não entra no MVP
Character Identity Manager completo, Motion Control, Voice/LipSync, editor de imagem avançado, Studio Universal, Workflow Builder, TikTok Shop Studio, mineração, afiliados, templates públicos, API pública.

**Critério de saída do MVP:** um usuário novo se cadastra, recebe créditos, gera uma imagem e um vídeo reais, baixa o resultado, vê o consumo no extrato e o admin vê a transação e a tarefa. **Tudo com teste E2E.**

---

## 3. Fases

### FASE 0 — Auditoria e planejamento ✅ (esta entrega)
**Entregue:** 6 documentos de auditoria/comparação + arquitetura + plano + custos + riscos.
**Bloqueio:** aprovação explícita.

---

### FASE 1 — Fundação (base técnica)
**Objetivo:** esqueleto confiável do SaaS.

| Bloco | Entregável |
|---|---|
| Projeto | Next.js + TypeScript strict, ESLint, Prettier, CI |
| Banco | PostgreSQL + ORM + migrations versionadas |
| Auth | Sessão segura, verificação de e-mail, reset, OAuth Google |
| Multi-tenant | `organizations`, `memberships`, `roles`, policies de isolamento |
| Design System | tokens, 20 componentes base, temas, Storybook |
| App shell | sidebar, header, navegação, estados de erro/loading |
| Dashboard | saldo, consumo, recentes, atalhos |
| Observabilidade | logs estruturados, error tracking, healthcheck |
| Testes | unitários de auth/permissões + E2E de cadastro/login |

**Complexidade:** média · **Depende de:** nada
**Risco principal:** modelagem de tenant errada → retrabalho em tudo.

---

### FASE 2 — Infraestrutura comercial
**Objetivo:** a plataforma sabe cobrar e medir.

| Bloco | Entregável |
|---|---|
| Créditos | ledger, tipos (promo/bônus/assinatura/comprado), expiração, extrato |
| Cobrança | requisição atômica de crédito, reserva → consumo → estorno |
| Idempotência | chave por operação, dedupe de webhook |
| Planos | catálogo versionado, limites e preços |
| Assinaturas | criação, upgrade, downgrade, cancelamento, renovação |
| Pagamentos | checkout + webhook validado (assinatura de origem) |
| Faturas | histórico, status, reembolso |
| Admin | usuários, créditos, assinaturas, transações |
| Testes | unitários de crédito + integração de webhook + E2E de compra em sandbox |

**Complexidade:** alta · **Depende de:** Fase 1
**Risco principal:** double-charge / crédito fantasma. Mitigação: ledger append-only + constraints + testes de concorrência.

---

### FASE 3 — Studio de imagem e vídeo
**Objetivo:** primeiro valor real entregue ao usuário.

| Bloco | Entregável |
|---|---|
| Camada de IA | `AIProvider` por capacidade, adaptadores, registry, health |
| Tarefas | `ai_tasks` com estados, fila, worker, retry/backoff, timeout |
| Imagem | texto→imagem, imagem→imagem, opções reais do provedor |
| Vídeo | imagem→vídeo, duração/resolução suportadas |
| Uploads | validação de MIME real, limites, antivírus, storage S3 |
| Resultado | preview, download, salvar na biblioteca |
| Custo | estimativa antes de executar + cobrança após sucesso |
| Biblioteca | grid, filtros, reuso, exclusão |
| Admin | monitor de fila, tarefas travadas, reprocessar |
| Testes | adaptadores com mock + 1 teste real em sandbox + E2E de geração |

**Complexidade:** alta · **Depende de:** Fase 2
**Risco principal:** custo do provedor > receita do crédito. Mitigação: tabela de custo versionada e alerta de margem.

---

### FASE 4 — Personagens e consistência
**Objetivo:** diferencial defensável.

| Bloco | Entregável |
|---|---|
| Character | CRUD, atributos, refs, histórico, variações |
| Identity Manager | referência principal + auxiliares, "receita" de consistência por modelo |
| Consistência | referência de imagem + parâmetros por adaptador + score de similaridade |
| Assistente | wizard de criação (formulário → prompt) |
| Variações | gerar variações mantendo identidade |
| Reuso | personagem disponível em todas as ferramentas |
| Testes | E2E de criação + geração com personagem + regressão visual manual |

**Complexidade:** muito alta · **Depende de:** Fase 3
**Risco principal:** prometer consistência que o modelo não entrega. Mitigação: comunicar limite, medir e mostrar "nível de semelhança".

---

### FASE 5 — Ferramentas avançadas
**Objetivo:** paridade competitiva.

| Bloco | Entregável |
|---|---|
| Motion Control | imagem + vídeo ref., validações, custo por segundo |
| Voz | TTS, idiomas, velocidade/entonação |
| Lip Sync | vídeo + áudio, presets, custo |
| Editor de imagem | canvas, operações encadeadas, histórico, antes/depois |
| Upscale | imagem e vídeo |
| Testes | E2E por ferramenta + limites de upload |

**Complexidade:** alta · **Depende de:** Fase 4
**Risco:** cada ferramenta é um provedor diferente → multiplica integrações.

---

### FASE 6 — Studio Universal
**Objetivo:** criação guiada por blocos.

- 15 blocos configuráveis, preview do prompt em tempo real.
- Adaptadores de prompt por modelo (não assumir parâmetros universais).
- Salvar configuração como template.
- Enviar resultado para imagem/vídeo/workflow.

**Complexidade:** média-alta · **Depende de:** Fase 3/4

---

### FASE 7 — Workflow Builder
**Objetivo:** automação real (benchmark Octuz).

- DAG com validação de ciclos, nodes tipados, handles.
- Execução assíncrona com dependências, paralelismo e retomada.
- Custo por node e total antes de executar.
- Cancelamento, retry, logs por node.
- Templates de workflow.

**Complexidade:** muito alta · **Depende de:** Fases 3–6
**Risco:** é o módulo mais caro. Só iniciar com Fase 3 estável.

---

### FASE 8 — Comércio e conteúdo
- TikTok Shop Studio (produto → foto/vídeo → roteiro → narração).
- Mineração de produtos/virais com fonte declarada.
- Campanhas e biblioteca comercial.
- Templates de anúncio.

**Complexidade:** média-alta · **Depende de:** Fase 4/5/7

---

### FASE 9 — Endurecimento e lançamento
- Pentest, rate limiting, moderação, LGPD, retenção.
- Performance, cache, CDN, otimização de custo.
- Monitoramento, alertas, runbooks.
- Documentação final, status page, onboarding.
- Migração de dados de beta, plano de rollback.

**Complexidade:** alta · **Depende de:** todas

---

## 4. Dependências entre fases

```
F0 → F1 → F2 → F3 → F4 → F5 → F6 → F7 → F8 → F9
                 ↘ F6 ↗   ↘ F8 ↗
```

- F4 (personagem) pode rodar em paralelo com F3 se houver 2 squads.
- F6 e F8 não bloqueiam F7, mas F7 se beneficia de F6.
- F9 não é "o fim": segurança e custo são contínuos.

---

## 5. Estimativa de esforço (não é promessa de prazo)

Unidade: **semanas-dev** (1 dev sênior, tempo integral), incluindo teste e revisão.

| Fase | Esforço | Faixa |
|---|---|---|
| F1 Fundação | 6 | 5–8 |
| F2 Comercial | 8 | 6–11 |
| F3 Imagem/Vídeo | 10 | 8–14 |
| F4 Personagens | 10 | 8–14 |
| F5 Avançadas | 12 | 9–16 |
| F6 Studio Universal | 5 | 4–7 |
| F7 Workflow | 14 | 11–20 |
| F8 Comércio | 8 | 6–11 |
| F9 Endurecimento | 8 | 6–12 |
| **Total** | **81** | **63–113** |

### Tradução por equipe (referência, não compromisso)

| Equipe | MVP (F1–F3) | Plataforma completa (F1–F9) |
|---|---|---|
| 1 dev full-stack sênior | ~6–8 meses | ~20–28 meses |
| 2 devs + 1 designer | ~3–4 meses | ~10–14 meses |
| 4 devs + designer + QA | ~6–8 semanas | ~5–7 meses |

> ⚠️ Estimativas assumem escopo congelado por fase. Mudança de escopo no meio invalida a faixa.

---

## 6. Riscos técnicos

| # | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | Custo de vídeo inviabiliza margem | Alta | Alto | Tabela de custo versionada, alerta de margem, limite por plano, renegociação |
| R2 | Provedor muda preço/API sem aviso | Alta | Alto | Camada de adaptadores + 2 provedores por capacidade crítica |
| R3 | Consistência de personagem decepciona | Alta | Alto | Medir similaridade, comunicar limite, permitir retoque |
| R4 | Fila trava/tarefa órfã | Média | Alto | Heartbeat, timeout, reconciliação, reprocessar no admin |
| R5 | Webhook duplicado gera crédito dobrado | Média | Alto | Idempotência por `event_id`, unique constraint |
| R6 | Abuso de plano gratuito | Alta | Médio | Limite diário, device fingerprint, moderação, CAPTCHA |
| R7 | Conteúdo proibido (menor, celebridade, sexual) | Média | **Muito alto** | Moderação em 2 camadas, bloqueio, auditoria, termos |
| R8 | Vazamento entre tenants | Baixa | **Muito alto** | RLS/policy + testes de isolamento |
| R9 | Upload malicioso | Média | Alto | MIME real, antivírus, sandbox de processamento |
| R10 | Lock-in de fornecedor | Média | Médio | Interfaces + adaptadores + dados exportáveis |
| R11 | Complexidade do workflow subestimada | Alta | Alto | Entregar v1 com DAG simples; evoluir |
| R12 | Dependência de um único gateway | Baixa | Médio | Abstração de billing + segundo gateway |
| R13 | Direito de imagem/voz | Média | Alto | Consentimento verificável + remoção sob solicitação |
| R14 | LGPD (dados biométricos) | Média | Alto | Base legal, retenção curta, DPO, DPIA |

---

## 7. Custos operacionais estimados (ordem de grandeza)

> Premissas: 500 usuários ativos, 15% pagantes, mix majoritário de imagem. Valores em USD, convertidos a ~R$5,40. **Estimativa de planejamento, não orçamento fechado.**

| Item | Faixa mensal |
|---|---|
| Hospedagem app (Vercel/similar) | US$ 20–150 |
| Banco gerenciado | US$ 25–120 |
| Redis/fila | US$ 10–60 |
| Storage + CDN (1 TB) | US$ 30–120 |
| Workers (2–4 instâncias) | US$ 40–200 |
| Monitoramento/erros | US$ 0–80 |
| E-mail transacional | US$ 10–40 |
| **Infra base** | **US$ 135–770** |
| **Custo variável de IA** | **proporcional ao uso** (ver `CUSTOS_E_RISCOS.md`) |

**Regra de ouro:** o custo variável de IA deve ficar **abaixo de 35%** da receita de créditos. Acima de 50%, o modelo quebra.

---

## 8. Estratégia de entrega

1. **Vertical slice primeiro:** 1 imagem + 1 vídeo funcionando de ponta a ponta antes de abrir a 2ª ferramenta.
2. **Feature flag** por ferramenta e por provedor.
3. **Beta fechado** com 20 usuários na Fase 3.
4. **Cobrança em sandbox** até a Fase 3 estar estável; produção só na Fase 4.
5. **Congelamento de escopo** no início de cada fase.

---

## 9. Critérios de "pronto" (Definition of Done)

Uma funcionalidade só é considerada concluída quando:
- [ ] Tem contrato de API documentado.
- [ ] Tem validação de entrada no servidor.
- [ ] Tem autorização por tenant.
- [ ] Tem estados de loading, vazio, erro e sucesso.
- [ ] Tem custo exibido antes da execução (quando consome crédito).
- [ ] Tem teste unitário da regra de negócio.
- [ ] Tem teste E2E do caminho feliz.
- [ ] Tem log estruturado e rastreável.
- [ ] Funciona em mobile (≥360px).
- [ ] Passa em revisão de acessibilidade básica.

---

## 10. O que NÃO faremos

- Não copiar identidade visual, copy ou código das referências.
- Não prometer consistência perfeita de personagem.
- Não criar botão sem ação.
- Não simular métricas de vendas como se fossem reais.
- Não usar voz/rosto de pessoa real sem consentimento verificável.
- Não cobrar no frontend.
- Não avançar de fase sem aprovação.

---

## 11. Decisões que precisam da sua aprovação

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| D1 | Nome/marca | definir agora ou usar codinome `ORION` | usar codinome até validar marca |
| D2 | Plano gratuito | sim / não | **sim**, com 30–50 créditos e marca d'água |
| D3 | Multi-tenant | single-user / org desde o início | **org desde o início** (agências) |
| D4 | Gateway de pagamento | Stripe / Mercado Pago / ambos | **Stripe** (assinatura) + **Mercado Pago** (PIX) na Fase 2.1 |
| D5 | Auth | própria / provedor | provedor gerenciado (menos risco) |
| D6 | ORM | Prisma / Drizzle | **Drizzle** (SQL explícito, RLS-friendly) |
| D7 | Fila | Redis+BullMQ / Postgres / serviço gerenciado | **Redis + BullMQ** |
| D8 | Storage | S3 / R2 | **S3-compatível** (R2 para custo) |
| D9 | Provedores de IA iniciais | ver `INTEGRACOES_IA.md` | 2 imagem + 1 vídeo, todos com API oficial |
| D10 | Política de conteúdo | rígida / permissiva | **rígida** (18+, sem celebridade, moderação 2 camadas) |
| D11 | Orçamento de infra/IA | definir teto mensal | definir antes da Fase 3 |
| D12 | Equipe e prazo | interna / agência / mista | informar para recalibrar estimativas |
| D13 | Idioma do produto | pt-BR / multi-idioma | pt-BR no MVP, i18n preparado |
| D14 | Escopo do MVP | conforme §2 | aprovar ou cortar/adicionar |

---

## 12. Próximo passo

Aguardando a mensagem:

> **"APROVADO, PODE COMEÇAR."**

Ao receber, inicio **exclusivamente a Fase 1**, com relatório ao final.
