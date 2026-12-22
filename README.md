# Projeto ORION — Plataforma SaaS de IA

> **Estado atual:** **Fase 10 concluída** (pós-lançamento: RLS estrita fail-closed, papel de runtime `orion_app`, banco de sistema para webhooks/worker). Próximos passos: itens pendentes da Fase 9 e evolução do produto.

> **Uso atual:** a aplicação roda localmente com PGlite e e-mails gravados em `.data/mail`. Para abrir a usuários externos, ainda é necessário configurar PostgreSQL, Redis, armazenamento, envio real de e-mail, provedor de IA e pagamentos. Sem `FAL_KEY`, as gerações falham de forma explícita. O transporte `smtp` em `src/lib/mailer.ts` ainda não está implementado.

> **PGlite local:** mantenha apenas um processo acessando o mesmo `PGLITE_DATA_DIR`. Pare o servidor antes de rodar migrações, seed ou scripts diretos no banco. O Studio processa novas tarefas no próprio servidor de desenvolvimento quando o banco é PGlite.

> **Provedores de imagem:** configure `FAL_KEY`, `GOOGLE_API_KEY` (Google AI Studio), `OPENAI_API_KEY` ou `NVIDIA_API_KEY` em `.env.local` e reinicie o servidor. O Studio mostra apenas modelos dos provedores configurados. Os créditos do ORION são internos; cada API pode exigir saldo ou faturamento próprio. Google, OpenAI e NVIDIA estão ligados à geração de uma imagem a partir de texto. O custo em créditos é uma estimativa interna, não o preço cobrado pelo provedor.

Uma plataforma única de criação com IA — imagem, vídeo, personagem, voz, motion, workflow e comércio — construída com arquitetura própria, multi-tenant, créditos auditáveis e operação comercial real.

---

## Comece por aqui

| Documento | Para que serve |
|---|---|
| [`docs/00_LEIA-ME.md`](docs/00_LEIA-ME.md) | Índice e ordem de leitura |
| [`docs/AUDITORIA_OCTUZ.md`](docs/AUDITORIA_OCTUZ.md) | Auditoria da referência 1 |
| [`docs/AUDITORIA_LUNVOX.md`](docs/AUDITORIA_LUNVOX.md) | Auditoria da referência 2 |
| [`docs/MATRIZ_COMPARATIVA_REFERENCIAS.md`](docs/MATRIZ_COMPARATIVA_REFERENCIAS.md) | O que absorver, combinar e evitar |
| [`docs/PLANO_DE_DESENVOLVIMENTO.md`](docs/PLANO_DE_DESENVOLVIMENTO.md) | Fases, MVP, esforço, riscos, decisões |
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Stack, camadas, fluxo de geração |
| [`docs/BANCO_DE_DADOS.md`](docs/BANCO_DE_DADOS.md) | ER, tabelas, índices, RLS |
| [`docs/RLS.md`](docs/RLS.md) | RLS estrita, papéis, `DATABASE_URL_SYSTEM`, checklist |
| [`docs/INTEGRACOES_IA.md`](docs/INTEGRACOES_IA.md) | Provedores, adaptadores, resiliência |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) | Identidade visual própria e tokens |
| [`docs/SEGURANCA.md`](docs/SEGURANCA.md) | Ameaças, RLS, LGPD, consentimento |
| [`docs/TESTES.md`](docs/TESTES.md) | Estratégia e matriz de testes |
| [`docs/CUSTOS_E_RISCOS.md`](docs/CUSTOS_E_RISCOS.md) | Unit economics e riscos |
| [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) | Especificação da API |

---

## O que é o produto

Um ecossistema onde o usuário:

1. Descobre um produto ou define um personagem.
2. Mantém a identidade visual desse personagem entre gerações.
3. Gera imagens, vídeos, voz e lipsync.
4. Automatiza a produção com workflows.
5. Organiza tudo em projetos.
6. Paga por uso com créditos transparentes.

---

## Diferenciais em relação às referências

- **Plano gratuito real** (ambas não têm).
- **Projeto** como unidade central (nenhuma tem).
- **Multi-tenant** para agências (nenhuma tem).
- **Custo por segundo + estimativa antes de gerar**.
- **Fila transparente** com ETA e notificação.
- **Consistência de personagem com método declarado e limite honesto**.
- **Governança de consentimento** para voz e rosto.
- **Admin com auditoria imutável** e RBAC no servidor.

---

## Pré-requisitos (para a Fase 1)

- Node.js 22+
- **Em desenvolvimento: nenhum serviço externo** — usa PGlite (Postgres WASM em `.data/pglite`) e mail driver `file` (grava JSON em `.data/mail/`).
- **Para Fase 3.1+ (worker distribuído): Redis 7+** (opcional em dev, obrigatório em produção).
- Em produção: PostgreSQL 16+, Redis 7+, storage S3-compatível, chaves de provedores de IA (Fase 3+).

---

## Início rápido (desenvolvimento)

```bash
# 1. Instala dependências
npm install

# 2. Aplica migrations + seed no PGlite (.data/pglite)
npm run db:migrate
npm run db:seed

# 3. Sobe o servidor de desenvolvimento
npm run dev
# → http://localhost:3000
```

**Fluxo manual de teste (Fase 1–2):**
1. Acesse `/register` → crie conta (nome, e-mail, senha, organização opcional).
2. Na tela de sucesso, clique **"Confirmar e-mail agora (desenvolvimento)"** (link exposto pois `AUTH_DEV_EXPOSE_TOKENS=true`).
3. Em `/verify-email`, o token é validado → **"Entrar"**.
4. `/login` com as credenciais → redireciona para `/dashboard`.
5. Navegue: `/team`, `/settings`, `/security` (troca de senha, lista de sessões, revogação).
6. E-mails de dev ficam em `.data/mail/*.json`.

**Teste do Studio (Fase 3):**
1. Acesse `/studio` → selecione modelo (ex: FLUX Pro), escreva prompt, clique **Gerar imagem**.
2. Custo estimado em créditos mostrado antes de executar.
3. Resultado aparece na galeria com preview, download e favorito.
4. Histórico recente mostra prompt, modelo, timestamp.
5. Worker roda em background: `npm run worker:ai` (terminal separado).

**Testes:**
```bash
npm run typecheck   # TypeScript strict, sem erros
npm test            # 108 testes (unit + integração) passando
npm run build       # Next.js build de produção ok
```

**Worker distribuído (Fase 3.1):**
```bash
# Requer Redis rodando (docker run -p 6379:6379 redis:7)
npm run worker:ai:bullmq
```

**Character Manager (Fase 4):**
1. Acesse `/studio` → clique em "Studio" na sidebar → gerencie personagens.
2. Crie personagens com atributos (idade, gênero, cabelo, olhos, roupas, etc.).
3. Adicione referências visuais (upload de imagem via URL) e marque a primária.
4. Configure "receitas de consistência" por modelo (FLUX Pro, FLUX LoRA, etc.).
5. Gere variações (outfit, pose, expression) e veja o score de consistência.
6. Use o Identity Kit API (`/api/characters/[id]/identity-kit`) para integrar no Studio.

**Ferramentas avançadas e editor (Fase 5):**
1. Acesse `/studio/tools` — o hub mostra disponibilidade real (modelo ativo no banco) e avisos de endpoint não validado.
2. Escolha uma ferramenta (motion control, voz, lip sync, upscale) → envie os arquivos → o custo é estimado no servidor → **Executar**.
3. O resultado é consultado por polling e exibido com download. As tarefas precisam do worker: `npm run worker:ai`.
4. Acesse `/studio/editor` → envie uma imagem → aplique rotações, espelhamento, corte, redimensionamento e ajustes.
5. Use **Antes/depois**, remova operações do histórico (a cadeia é revalidada no servidor) e **Salvar versão** (gera um ativo real).
6. Com a versão salva, **Aplicar upscale 2×** usa a ferramenta de upscale de imagem.
7. Uploads sem S3 ficam em `.data/uploads` e são servidos com sessão obrigatória por `/api/files/...`.

**Studio Universal (Fase 6):**
1. Acesse `/studio/universal` → escolha **Imagem** ou **Vídeo** na aba superior.
2. Selecione o modelo (FLUX Pro, FLUX Pro Ultra ou Veo 2) — modelos indisponíveis aparecem com motivo explícito na seção final.
3. Preencha os 15 blocos: Assunto, Ação, Cenário, Estilo, Iluminação, Câmera, Lente, Composição, Paleta, Atmosfera, Detalhes, Textura (múltipla), Evitar, Proporção, Duração (só vídeo).
4. O **preview do prompt** atualiza em tempo real (debounced 400 ms) com: prompt positivo, negative prompt (ou incorporado ao prompt), parâmetros normalizados, avisos de clamp, custo estimado, moderação e `verificationNote` se endpoint não validado.
5. **Salve como template** (nome + descrição) → reaparece na lista com contagem de uso; **Carregar** aplica modo, modelo e blocos.
6. **Gerar** cria a tarefa real (reserva créditos, audita, polling do provedor); resultado aparece com **Download** e, para imagens, **Abrir no editor**.
7. "Enviar ao workflow" permanece desabilitado (tooltip: Fase 7).
8. Teste a integração Studio→Editor: gere uma imagem → clique **Abrir no editor** → abre `/studio/editor?asset=<id>` com sessão já iniciada.

**Workflow Builder (Fase 7):**
1. Acesse `/workflow` → clique **Novo Workflow** → defina nome e descrição.
2. Arraste nodes da paleta lateral (14 tipos: geração, upscale, inpainting, lipsync, TTS, motion control, editor, controle de fluxo).
3. Conecte outputs a inputs clicando nos handles (base visual; conexão real via JSON).
4. Configure cada node no painel lateral (JSON config).
5. **Salvar** valida DAG (sem ciclos) e estima custo total por node.
8. **Publicar** muda status para `active`; **Executar** reserva créditos e inicia execução assíncrona.
9. Acompanhe execução em `/workflow/[id]/execute` (polling de status, logs por node).
10. **Templates:** salve workflows como templates reutilizáveis (categoria, público/privado).

**Comércio e conteúdo (Fase 8):**
1. **Produtos:** `POST /api/products` cria produto com nome, SKU, preço, personagem opcional, assets de imagem/vídeo.
2. **Campanhas:** `POST /api/campaigns` agrupa produtos, define orçamento, workflow de geração, metas (targets) e datas.
3. **Templates de Anúncio:** `POST /api/ad-templates` define estrutura declarativa (slots de mídia, textos, CTAs, variáveis `{{product.name}}`, `{{product.price}}`).
4. **Mineração:** `POST /api/mined-products` registra produto descoberto com fonte obrigatória (TikTok, Instagram, YouTube, Amazon, AliExpress, manual), URL única, métricas da fonte.
5. **Promoção:** `POST /api/mined-products/[id]` promove produto minerado a produto do catálogo (copia dados, cria produto vinculado).
6. **Assets Comerciais:** `POST /api/commercial-assets` vincula asset gerado a produto/campanha/template, define `usageType` (hero, carousel, story, reel) e `platform` (tiktok, instagram, facebook, youtube, google); `POST /api/commercial-assets/[id]` aprova para uso.
7. **Integração:** produtos usam `characterId` para consistência visual no Studio Universal; campaigns referenciam workflows do Workflow Builder.

**Endurecimento e Lançamento (Fase 9):**
1. **Rate Limiting Redis:** Configure `REDIS_URL` e reinicie — rate limit passa a usar sliding window no Redis (fallback memória se indisponível).
2. **Moderação:** `moderatePrompt` detecta PII (email, CPF, CNPJ, telefone), spam, categorias (sexual, violência, menores, ódio, assédio, auto-harm). Logs em `moderation.attempt`.
3. **LGPD:** `POST /api/lgpd/export` solicita exportação completa; `POST /api/lgpd/deletion` solicita eliminação. Rate limit 1/dia/usuário. Políticas de retenção: 7 anos (auditoria/financeiro), 1 ano (operacional), 30 dias (sessões).
4. **Cache:** `cacheGetOrSet(key, fetcher, {ttlMs})` — usa Redis se `REDIS_URL` configurado, senão memória. Invalidação por padrão ou tags.
5. **Monitoramento:** `metricsIncrement`, `metricsGauge`, `metricsHistogram`; health checks em `/api/health`; alertas com `triggerAlert`; runbooks em `getRunbooks()`.

**RLS estrita (Fase 10):**
1. Migração `0018_rls_strict.sql` troca o fail-open por policies **fail-closed**: sem `app.org_id` na transação, nenhuma linha de tenant é visível/gravável.
2. `withTenant(db, session, fn)` abre a transação já com `app.org_id`/`app.user_id`; todas as 51 rotas de tenant e as páginas de dashboard/equipe usam esse escopo.
3. `orion_app` (NOLOGIN, NOBYPASSRLS) recebe DML; em produção o login deve ser um papel não-owner com `GRANT orion_app`.
4. Webhooks, worker de IA e aceite de convite usam `DATABASE_URL_SYSTEM` (papel `BYPASSRLS`).
5. `webhook_events` fica com RLS habilitada e **sem policies** (deny-all para o runtime).
6. Detalhes e checklist: [`docs/RLS.md`](docs/RLS.md).

---

## Status

| Fase | Status |
|---|---|
| F0 Auditoria e planejamento | ✅ concluída |
| F1 Fundação | ✅ concluída (2026-11-16) |
| F2 Comercial | ✅ concluída (2026-11-16) |
| F3 Studio imagem/vídeo | ✅ concluída (2026-11-16) |
| F3.1 Hardening & Escala | ✅ concluída (2026-11-16) |
| F4 Personagens | ✅ concluída (2026-11-16) |
| F5 Ferramentas avançadas | ✅ concluída (2026-11-17) |
| F6 Studio Universal | ✅ concluída (2026-11-17) |
| F7 Workflow Builder | ✅ concluída (2026-11-17) |
| F8 Comércio e conteúdo | ✅ concluída (2026-11-17) |
| F9 Endurecimento e lançamento | ✅ concluída (2026-11-17) |
| F10 RLS estrita (pós-lançamento) | ✅ concluída (2026-11-25) |

---

## Licença

A definir (proprietária).
