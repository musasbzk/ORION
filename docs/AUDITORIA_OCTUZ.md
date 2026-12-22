# AUDITORIA — OCTUZ AI

> **Data da auditoria:** 16/11/2026
> **Método:** navegação real em navegador Chromium, leitura da árvore de acessibilidade, inspeção de HTML/SSR, análise de bundles JavaScript públicos, requisições de rede e documentos legais publicados.
> **Escopo:** superfície pública + shell do app acessível sem autenticação.
> **Regra:** nada abaixo foi inventado. Cada afirmação está marcada como **[OBSERVADO]**, **[ANUNCIADO]** (copy/marketing), **[INFERIDO]** (conclusão a partir de evidência técnica) ou **[NÃO VERIFICADO]**.

---

## 1. Identidade e posicionamento

| Item | Valor |
|---|---|
| Domínio | `octuz.ai` |
| Idioma | pt-BR |
| Meta title | "Octuz AI — Crie conteúdo com IA" |
| Meta description **[OBSERVADO]** | "Crie vídeos, imagens e conteúdo viral com as melhores IAs do mundo. Workflows visuais, criadores IA e mais." |
| Proposta central **[ANUNCIADO]** | "Gere seu Influencer IA ultra realista em 1 minuto e faça vendas 24/7 com vídeos virais" |
| Promessa secundária **[ANUNCIADO]** | "Copie workflows que funcionam como máquina de conteúdos 24h por dia… sem mostrar o seu rosto" |
| Público-alvo **[ANUNCIADO]** | Media buyers, infoprodutores, sellers (Shopee/TikTok Shop), social media, criadores de UGC, freelancers |
| Tom visual | Dark-first, fundo `#060608`, gradientes violeta, estética "creator economy" |
| Empresa | Octuz AI LTDA **[OBSERVADO no rodapé/legal]** |
| Contato | `octuz@octuz.ai` (DPO), `suporteonline24horas@gmail.com`, WhatsApp +55 14 99834-8626 |
| Redes | Instagram `@octuz.ai` |

**Posicionamento real:** não é uma plataforma "faça tudo", é uma **máquina de criativos publicitários** — influencer virtual + workflow + vídeo vertical + mineração de produto. O eixo narrativo é "troque N assinaturas por uma".

---

## 2. Stack técnica observada

| Camada | Evidência **[OBSERVADO]** | Conclusão |
|---|---|---|
| Framework | HTML com `_next/static/*`, App Router (`/chunks/app/page-*.js`) | **Next.js** (App Router) |
| Hospedagem | `data-dpl-id="dpl_..."`, build com `?dpl=` | **Vercel** |
| UI | Tailwind (classes utilitárias nos bundles), tema escuro, `#0A0A0A` no login | React + Tailwind |
| Auth/DB/Storage | `https://vovdawlgcxgqecmfxjyv.supabase.co`, `auth/v1`, `rest/v1`, `storage/v1` | **Supabase** |
| Auth social | Botão "Continuar com Google" | OAuth Google via Supabase |
| Pagamentos | `https://pay.cakto.com.br` | **Cakto** (gateway BR; PIX/cartão) |
| IA (proxy) | Supabase Edge Functions `kie-proxy` e `agent-octuz` | **[INFERIDO]** integração via agregador **Kie.ai** (o nome da função é literal) |
| Mídia de IA | `cdn.higgsfield.ai`, `static.higgsfield.ai` | Ativos/exemplos servidos pela Higgsfield |
| Analytics | `us.i.posthog.com` (PostHog), `connect.facebook.net` (Meta Pixel), `cdn.utmify.com.br` (Utmify) | Product analytics + attribution |
| Vídeo de venda | `scripts.converteai.net`, `cdn.converteai.net`, `api.vturb.com.br` | VTurb/ConverteAI (VSL) |
| Estado de workflow | `localStorage`: `octuz-workflows`, `octuz-workflow-active-tasks-v1`, `octuz-current` | Persistência local de workflows + retomada de tarefas |
| API de landing | `GET /api/landing-products` (200 JSON) | Feed público da mineração |

**Observação de arquitetura:** o app inteiro do Octuz roda **dentro do mesmo Next.js** do site de marketing (`octuz.ai/studio-ia`, `/gerar-imagem`, etc.). Não há subdomínio `app.` (testados `app`, `studio`, `dashboard`, `api`, `painel` → **NXDOMAIN**).

---

## 3. Mapa de páginas públicas

| Rota | Status | Conteúdo |
|---|---|---|
| `/` | 200 | Landing (SSR) + shell do app |
| `/login` | 200 | Login (Google + e-mail/senha), captura de UTM |
| `/precos` | 200 | Página de planos (renderizada no cliente) |
| `/termos` | 200 | Termos de Uso |
| `/privacidade` | 200 | Política de Privacidade (LGPD) |
| `/reembolso` | 200 | Política de Reembolso |
| `/uso-aceitavel` | 200 | Política de Uso Aceitável |
| `/studio-ia` | 200 | Ferramenta (bloqueada por plano) |
| `/gerar-imagem` | 200 | Ferramenta (bloqueada por plano) |
| `/gerar-video` | 200 | Ferramenta (bloqueada por plano) |
| `/motion` | 200 | Motion Control (bloqueada por plano) |
| `/editar-imagem` | 200 | Editor (bloqueado por plano) |
| `/workflows` | 200 | Editor de workflows (bloqueado por plano) |
| `/admin`, `/dashboard`, `/app`, `/planos`, `/features`, `/criadores`, `/ferramentas` | 404 | Não existem (verificado) |

**`robots.txt` e `sitemap.xml` retornam 404** — o site não expõe mapa de rotas; a descoberta foi feita por navegação e leitura de bundle.

---

## 4. Landing page — estrutura completa

Ordem real das seções **[OBSERVADO]**:

1. **Header** — logo (botão "topo"), nav: Ferramentas, Bônus, Planos, Dúvidas; CTA "Entrar".
2. **Hero** — H1 "Gere seu Influencer IA ultra realista em 1 minuto e faça vendas 24/7 com vídeos virais"; CTA primário "Gerar vídeos com IA"; vídeo de fundo (`/octuz-hero.mp4`).
3. **FERRAMENTAS** — "Tudo numa ferramenta só, sem 5 assinaturas diferentes".
4. **WORKFLOW AUTOMÁTICO** — "+20 IAs em 1 workflow"; bullets: arraste/conecte, custo em créditos antes de gerar, salve e reuse.
5. **Influencers IA** — avatares com rosto, voz e personalidade.
6. **Motion Control** — transferência de movimento + lip sync, com bloco ANTES/DEPOIS.
7. **Skin Enhancer** — remoção de "cara de IA", poros e textura de pele.
8. **Imagens Full HD** — fotos para ads, catálogo, social.
9. **Vídeos Ultra Realistas** — Kling, Veo 3.1, Seedance.
10. **RADAR DE PRODUTOS** — "Últimos adicionados", "Faturamento estimado", gráfico "Curva ilustrativa · 7 dias".
11. **Mineração com IA** — produtos mais vendidos + vídeos virais para "copiar e colar".
12. **COMO FUNCIONA (01/03)** — Selecione o modelo → Dê forma ao conteúdo → Baixe e publique.
13. **BÔNUS — WORKFLOWS PRONTOS** — Influencers UGC TikTok Shop; Anúncios Meta Ads; Conteúdos virais; "+10 workflows".
14. **FAÇA AS CONTAS** — comparativo de custo de assinaturas separadas (tabela abaixo).
15. **PLANOS** — 4 planos, toggle Mensal/Anual -20%.
16. **SIMULE SEU USO** — seletor de plano + estimativa de imagens/vídeos/motion/upscale.
17. **RESULTADOS REAIS** — 12 depoimentos nominais com números de resultado.
18. **CTA final** — "Pronto para dominar as melhores ferramentas em um único lugar?"
19. **FAQ** — 7 perguntas.
20. **Footer** — Features (Criadores IA, Gerar Vídeo, Gerar Imagem, Motion Control, Upscale, Workflows), Plataformas (TikTok Shop, Instagram Shop, Shopee, Meta Ads, YouTube, Kwai), Recursos, legal.

### 4.1 Comparativo de preços de terceiros (usado como argumento de venda) **[ANUNCIADO]**

| Fornecedor | Preço citado | Modelos citados |
|---|---|---|
| Google (Flow Ultra) | R$ 1.375/mês | Veo 3.1, Gemini Omni, Nano Banana 2/2 Lite/Pro |
| OpenAI (ChatGPT Pro) | R$ 1.100/mês | GPT Image 2.5, Flare, Sunburst |
| Kling AI Pro | R$ 200/mês | Kling 2.5 Turbo Pro, 2.6, 3.0, Motion Control |
| Grok (X Premium+) | R$ 220/mês | Grok Imagine 2.0, Grok Vídeo 1.5 |
| ByteDance (Dreamina Advanced) | R$ 434,50/mês | Seedance 2.5/2/Mini/Fast, Seedream 4.5/5 |
| Topaz Studio | R$ 379,50/mês | Upscale imagem/vídeo |
| **Soma** | **~R$ 3.709/mês** | — |

> ⚠️ Uso de números de terceiros em marketing: risco de desatualização e de questionamento (CDC/CONAR). Nossa plataforma deve evitar comparativos nominais ou mantê-los com data e fonte.

---

## 5. Planos, créditos e unit economics

| Plano | Mensal | Anual (por mês) | Créditos/mês | Diferenciais **[ANUNCIADO]** |
|---|---|---|---|---|
| Fast 🪄 | R$ 67 | R$ 59,10 | 950 | Todos os modelos, Studio IA, biblioteca de prompts, mineração, workflows ilimitados, sem marca d'água |
| Starter ⚡ | R$ 97 | R$ 91,34 | 1.400 | + suporte prioritário |
| Plus ⭐ (mais vendido) | R$ 147 | R$ 134,32 | 2.100 | + templates exclusivos |
| Pro 🚀 | R$ 297 | R$ 274,00 | 4.200 | + suporte VIP, acesso antecipado |

Sem plano gratuito. Sem trial. **Paywall rígido**: `/studio-ia`, `/gerar-imagem`, `/gerar-video`, `/motion`, `/editar-imagem`, `/workflows` exibem "ACESSO BLOQUEADO — Escolha um plano para começar a criar".

### 5.1 Custos derivados do simulador **[OBSERVADO, cálculo próprio]**

Com 2.100 créditos:

| Categoria | Modelo | Qtd. estimada | Créditos por unidade |
|---|---|---|---|
| Imagem | Grok Imagine 2.0 | 525 imagens | ≈ 4 |
| Vídeo | Grok Vídeo 1.5 | 262 vídeos | ≈ 8 |
| Motion | Kling 2.6 Motion | 38 vídeos | ≈ 55 |
| Upscale | Topaz Imagem | 210 imagens | ≈ 10 |

Divulgação no próprio site: "Duração, qualidade e referências podem mudar o custo".

### 5.2 Leitura de negócio **[INFERIDO]**

- O crédito é a unidade de controle de margem; planos são apenas "pacotes de crédito" com preço psicológico.
- O custo real por vídeo (Kling/Veo) é a variável que define a saúde da operação. Um plano de R$ 67 com 950 créditos permite ~17 vídeos Kling de 5s (55 cr/unid.) — margem apertada se o custo do provedor não for negociado.
- A plataforma **não oferece degustação**, o que reduz conversão de topo de funil e aumenta dependência de tráfego pago/VSL.

---

## 6. App interno (shell acessível sem login)

A navegação é renderizada mesmo sem autenticação; cada ferramenta bloqueia na rota.

**Sidebar [OBSERVADO]:** Início · Histórico · Prompts · Mineração · Studio IA · Workflows · Gerar Imagem · Gerar Vídeo · Gerar Áudio · Motion Control · Editar Imagem · Upscale · "Ativar plano".

**Home do app:** "O que você vai criar hoje?" com cards: Studio IA ("Crie conteúdos em segundos sem utilizar prompts"), Workflows ("Crie conteúdos de forma automática"), Mineração ("Produtos e vídeos virais do TikTok Shop"), Gerar Imagem, Gerar Vídeo, Motion Control, Editar Imagem ("Troque roupa, cenário, pose ou pessoa"), Upscale ("4x"), Gerar Áudio ("vozes ultra realistas"), "Ver mais ferramentas".

**View IDs internos [OBSERVADO no bundle]:** `tool-studio-ia`, `tool-image`, `tool-vídeo`, `tool-audio`, `tool-motion`, `tool-edit`, `tool-upscale`, `workflows`, `mineracao`, `tools`, `editor`.

**Layout:** sidebar colapsável + barra inferior mobile (Início, Prompts, Histórico, Menu) + "Menu da conta".

---

## 7. Workflows — engenharia real

Motor **independente da UI**, com nodes executáveis e contexto de execução **[OBSERVADO]**.

**Tipos de node encontrados no engine:**

| Node | Função |
|---|---|
| `uploadNode` | Entrada de arquivo (imagem/vídeo) |
| `promptNode` | Texto/prompt estático |
| `promptGenNode` | Geração de prompt por IA |
| `imageGenNode` | Texto→imagem |
| `imageEditNode` | Edição de imagem |
| `videoGenNode` | Imagem/texto→vídeo |
| `motionNode` | Motion control (imagem + vídeo ref.) |
| `upscaleNode` | Upscale |
| `agentOctuzNode` | Agente de IA (prompt/roteiro) |

**Comportamentos observados no código:**
- Execução assíncrona com `taskId`, `creditCost` e polling (intervalo de ~5s).
- Registro de tarefa ativa em `localStorage` para **retomada** (`octuz-workflow-active-tasks-v1`).
- Validação de dependência: "Execute {X} primeiro antes de {Y}".
- Confirmação ao sair com alterações não salvas.
- Persistência de resultados no histórico (tabela de histórico via Supabase).
- Erros tratados por node (`status: success|error`) e por execução.

**Modelos e parâmetros vistos no engine:** `veo-3-1`, `kling-3.0/motion-control`, `bytedance/seedance-2-5`, `wan/3-0-video`, `gemini-omni`, `nano-banana-2`, `seedream`, `gpt-image-2`, `grok-imagine`, `topaz`; motion com `character_orientation`, `background_source`, `mode: 720p`, `_duration_hint`.

> **Conclusão:** o diferencial do Octuz não é a UI de workflow decorativa — é um motor com nodes tipados, custo por execução e retomada. É o benchmark mais forte das duas referências neste quesito.

---

## 8. Mineração de produtos

`GET https://octuz.ai/api/landing-products` → 200, JSON público:

```json
{"products":[
  {"id":"...","name":"Caixa de Som Bluetooth Portátil...","price":26.96,"sales":18000},
  {"id":"...","name":"Camiseta Esportiva Reset F1ANOS 2000...","price":39.9,"sales":3400},
  {"id":"...","name":"Caneca Misturadora Automática Elétrica USB...","price":33.99,"sales":10600}
]}
```

- Imagens hospedadas no Storage do Supabase (`mineracao-media/photos/*.webp`).
- Campo `sales` apresentado como vendas; a **fonte** não é declarada na API pública.
- O próprio site rotula o gráfico como "Curva ilustrativa" — bom sinal de transparência parcial; ainda assim o número de vendas pode ser estimativa e deve ser tratado como tal.

---

## 9. Autenticação e onboarding

- Login em `/login`: **Continuar com Google** ou **e-mail + senha**.
- Formulário de e-mail carrega campos ocultos `utm_source`, `utm_campaign`, `utm_medium`, `utm_content`, `utm_term` → **captura de atribuição no cadastro**.
- Verifica `email_confirmed_at`: usuário sem e-mail confirmado vê tela de confirmação.
- Redirecionamento pós-login via `?redirect=` (validado como path interno: `startsWith("/")`).
- Fluxo "Criar uma agora" no mesmo componente (`?view=sign-up`), sem página separada.
- Sem login social além de Google (sem Apple/Microsoft).

---

## 10. Pagamentos e reembolso

**Gateway:** Cakto (`pay.cakto.com.br`) **[OBSERVADO]**.

Política de reembolso **[OBSERVADO no documento público]**:
- 7 dias (Art. 49 CDC) **desde que < 20% dos créditos do ciclo** tenham sido consumidos.
- Créditos são "de consumo imediato" (custo do provedor no momento da geração).
- Reembolso **automático** em falha técnica da plataforma/provedor; rotina a cada 15 minutos devolve créditos.
- Sem reembolso para top-ups avulsos.
- Chargeback → acesso revogado, saldo zerado, e-mail/pagamento bloqueados.
- Cancelamento ≠ reembolso; acesso mantido até fim do ciclo.
- Estorno via Cakto em até 7 dias úteis após aprovação.

> **Benchmark valioso:** a regra dos 20% + devolução automática em falha é uma boa prática de defesa de margem e de confiança. Devemos adotar mecanismo equivalente (com auditoria e idempotência).

---

## 11. Painel administrativo

**[NÃO VERIFICADO]** — não há rota pública (`/admin` → 404). Porém o bundle expõe:

```js
isAdmin: e?.email === "contatoigorhs@gmail.com"
```

- Admin é definido por **e-mail hardcoded no frontend**. Isso é um cheiro de segurança relevante: o controle precisa ser server-side (role no banco + policy), nunca por comparação de string no cliente.
- Existe `isAdmin` consumido por `PricingPage`/layout e ação `octuz:open-topup`; `hasActivePlan` vem de `getSubscription()` e créditos de `getCredits()`.
- Não foi possível confirmar funcionalidades administrativas do Octuz (superfície não pública).

---

## 12. Conformidade e segurança — o que está publicado

**[OBSERVADO no site]**
- LGPD citada formalmente; DPO com e-mail dedicado; direitos do Art. 18.
- Subprocessadores declarados de forma genérica: autenticação/banco/armazenamento (Supabase, EUA, SCC), provedores de IA (recebem prompts e imagens, sem e-mail/nome no payload), pagamento PCI-DSS.
- Segurança declarada: HTTPS/TLS, hash de senha, **Row-Level Security (RLS)** para isolamento por usuário, backup diário com point-in-time recovery.
- 18+ obrigatório; contas de menores encerradas.
- Uso aceitável detalhado: deepfake malicioso, conteúdo sexual, menores, violência, celebridades, marcas, ódio, copyright, fraude, desinformação.
- Filtros de provedor podem bloquear gerações; **créditos são devolvidos automaticamente** nesses casos.

**[OBSERVADO como risco]**
- Admin por e-mail hardcoded no bundle (ver §11).
- `anon key` do Supabase necessariamente presente no cliente → exige RLS impecável; a política afirma RLS, mas não é auditável externamente.
- Coleta de UTM no formulário de login/cadastro sem aviso explícito de cookies na página (não localizei banner de consentimento).
- `robots.txt`/`sitemap.xml` ausentes (impacto de SEO, não de segurança).
- DPO anunciado com dois e-mails diferentes (`octuz@octuz.ai` e um Gmail) entre páginas — inconsistência de governança.

---

## 13. UX / Design observado

**Pontos fortes**
- Narrativa de conversão muito bem amarrada: dor → solução → prova → preço → FAQ.
- Simulador de uso por plano (reduz objeção "quantos vídeos eu consigo?").
- Blocos "antes/depois" para provar qualidade (Skin Enhancer, Motion).
- Workflows prontos como bônus ("não comece do zero") — reduz tempo até o primeiro valor.
- App com barra inferior mobile e sidebar colapsável.

**Pontos fracos**
- Excesso de depoimentos repetidos (o mesmo depoimento aparece mais de uma vez na página).
- Zero trial/freemium: o usuário precisa pagar antes de ver qualquer resultado.
- Comparativo de preços de terceiros exposto sem data de coleta.
- Ausência de páginas de SEO (só a raiz é indexável, e as rotas legais).
- Landing pesada (vídeo hero + muitos assets) — LCP tende a sofrer em 4G.

---

## 14. Limitações desta auditoria

| Limitação | Impacto no planejamento |
|---|---|
| Sem conta/credenciais de teste | Não foi possível executar gerações, medir tempo real, ver estados de progresso, erros e consumo de crédito dentro do produto |
| Paywall rígido | Telas internas das ferramentas não puderam ser inspecionadas visualmente |
| Admin não público | Escopo e profundidade do admin do Octuz são desconhecidos |
| Sem acesso a código-fonte | Conclusões vêm de bundle minificado; nomes de funções podem ser parciais |
| Fonte dos dados de mineração não declarada | Não é possível afirmar se `sales` é real, estimado ou agregado |
| Preços e modelos mudam | Todo número deve ser revalidado no momento da implementação |

---

## 15. O que vale absorver (e o que evitar)

**Absorver**
1. Motor de workflow com nodes tipados, custo por execução e retomada — é o coração do produto.
2. Transparência de custo **antes** de gerar ("Custo em créditos antes de gerar").
3. Devolução automática de créditos em falha técnica, com rotina de reconciliação.
4. Catálogo de workflows prontos por caso de uso (UGC, Meta Ads, viral).
5. Simulador de consumo por plano.
6. Mineração de produto integrada ao fluxo de criação (produto → imagem → vídeo).

**Evitar**
1. Admin por e-mail hardcoded.
2. Comparativo de preços de concorrentes sem fonte/data.
3. Depoimentos duplicados.
4. Ausência total de teste gratuito.
5. Concentração em um único agregador de IA (risco de preço e de disponibilidade).
6. Rotas legais sem padronização de contato/DPO.

---

## 16. Evidências coletadas

- `https://octuz.ai/` — landing, nav, planos, simulador, depoimentos, FAQ.
- `https://octuz.ai/login` — Google + e-mail, UTM hidden inputs, `?view=sign-up`.
- `https://octuz.ai/studio-ia` — paywall "ACESSO BLOQUEADO".
- `https://octuz.ai/gerar-imagem`, `/gerar-video`, `/motion`, `/editar-imagem`, `/workflows` — mesmas rotas bloqueadas.
- `https://octuz.ai/precos` — página de planos client-side.
- `https://octuz.ai/termos`, `/privacidade`, `/reembolso`, `/uso-aceitavel` — documentos legais.
- `https://octuz.ai/api/landing-products` — JSON de mineração.
- Bundles: `_next/static/chunks/app/page-*.js`, `app/login/page-*.js`, `app/precos/page-*.js`, `8199-*.js`, `4705-*.js`.
- Edge Functions: `functions/v1/kie-proxy`, `functions/v1/agent-octuz`.
