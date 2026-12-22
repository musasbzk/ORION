# MAPA DE NAVEGAÇÃO — REFERÊNCIAS

> Fluxos reconstruídos a partir de navegação real e das rotas declaradas nos bundles.
> Legenda: `→` navegação · `⛔` bloqueio por login/plano · `↺` redirect · `[modal]` sobreposição · `[estado]` estado interno.

---

## 1. OCTUZ AI

### 1.1 Árvore pública

```
/  (landing + app shell)
├── [header]
│   ├── Ferramentas  → âncora #ferramentas
│   ├── Bônus        → âncora #bonus
│   ├── Planos       → âncora #planos
│   ├── Dúvidas      → âncora #faq
│   └── Entrar       → /login
├── CTA "Gerar vídeos com IA" → /login
├── /login
│   ├── Continuar com Google → OAuth → [email confirmado?] → / ou ?redirect=
│   ├── Entrar com email     → [form e-mail + senha] → / ou ?redirect=
│   ├── Esqueci minha senha  → [modal/fluxo de recuperação]
│   └── Criar uma agora      → /login?view=sign-up
├── /precos           (página de planos)
├── /termos
├── /privacidade
├── /reembolso
└── /uso-aceitavel
```

### 1.2 Árvore do app (shell acessível; ferramentas bloqueadas)

```
/  (Início do app — "O que você vai criar hoje?")
├── sidebar (desktop) / barra inferior (mobile)
│   ├── Início        → /
│   ├── Histórico     → [view histórico]
│   ├── Prompts       → [biblioteca de prompts]
│   ├── Mineração     → [radar de produtos/vídeos]
│   ├── Studio IA     → /studio-ia        ⛔ plano
│   ├── Workflows     → /workflows        ⛔ plano
│   ├── Gerar Imagem  → /gerar-imagem     ⛔ plano
│   ├── Gerar Vídeo   → /gerar-video      ⛔ plano
│   ├── Gerar Áudio   → [view áudio]
│   ├── Motion Control→ /motion           ⛔ plano
│   ├── Editar Imagem → /editar-imagem    ⛔ plano
│   ├── Upscale       → [view upscale]
│   └── Ativar plano  → [modal de planos / checkout Cakto]
└── cards de ferramenta na home → mesma navegação acima
```

### 1.3 Fluxo de paywall (observado)

```
Usuário sem plano
   └── clica em qualquer ferramenta
        └── tela "ACESSO BLOQUEADO — Escolha um plano para começar a criar"
             ├── toggle Mensal / Anual (-20%)
             ├── 4 cards (Fast, Starter, Plus, Pro)
             └── "Assinar Agora" → checkout Cakto
```

### 1.4 Fluxo de workflow (inferido do engine + UI)

```
/workflows
├── canvas (nodes + edges)
├── adicionar node (upload, prompt, promptGen, imageGen, imageEdit, video, motion, upscale, agent)
├── conectar nodes
├── configurar node (lateral)
├── validar dependências ("Execute X primeiro antes de Y")
├── ver custo estimado
├── executar
│   ├── PENDING → QUEUED → PROCESSING → COMPLETED | FAILED
│   ├── polling ~5s por taskId
│   └── retomada via localStorage (octuz-workflow-active-tasks-v1)
└── salvar (localStorage + persistência de resultado no histórico)
```

### 1.5 Fluxo de mineração

```
Mineração
├── lista de produtos (nome, foto, preço, vendas)
├── "Curva ilustrativa · 7 dias"
├── produtos recentes
└── vídeos virais → "copiar e colar" (ação não verificada)
```

---

## 2. LUNVOX AI

### 2.1 Árvore pública

```
/
├── header: FERRAMENTAS · GALERIA · PLANOS · LOGIN · COMEÇAR
├── CTA "Começar Agora"        → /auth
├── "Ver Resultados"           → âncora galeria
├── "Criar minhas fotos/vídeos"→ /criar-video
├── "CRIAR MEU MODELO"         → /criar-video (assistente)
├── "Explorar biblioteca"      → /biblioteca-prompts-animacao
├── "Abrir Studio Universal"   → /criar-video (studio personalização)
├── "CRIAR INFLUENCIADOR"      → /criar-video
├── planos na landing          → /planos ⛔ (↺ /auth se deslogado)
├── FAQ (accordion)
└── footer
    ├── Gerar Foto / Imagem para Vídeo / Copiar Movimento → /criar-video
    ├── Planos e Preços → /planos
    ├── Minha Conta → /conta
    ├── Termos → /termos · Privacidade → /privacidade
    ├── suporte@lunvox.com · WhatsApp
    └── redes sociais
```

### 2.2 Árvore autenticada

```
/auth
├── Entrar (e-mail + senha)
├── Criar uma conta
├── Esqueceu a senha? → /forgot-password → e-mail → /reset-password
└── pós-login → /criar-video (ou rota de origem)

/criar-video  (hub)
├── Gerar Foto
├── TikTok Shop (Foto/Vídeo)
├── Video Studio (Animação Interativa)
├── Persona Swap
├── Motion Transfer
├── Vídeo Narrado (lipsync)
├── Studio Personalização (15 blocos)
├── Assistente de Modelos
├── Ferramentas (grid)
│   ├── Estilos de Cabelos
│   ├── Mistura de Imagens
│   ├── Restauração Ultra-HD
│   ├── Workflow → /flow
│   ├── Face Swap
│   └── Vestir com IA
├── tool dock (recolher/ampliar)
├── painel de configurações
├── resumo de custo
└── preview da criação

/flow            → Flow Builder (nodes)
/fluxo-2         → Flow Builder v2
/tiktok-shop-video
/lipsync
/gerador-audio
/avatares
/historico
/minha-nuvem
/conta
/treinamento
/afiliado
/status-persistencia
```

### 2.3 Árvore administrativa

```
/admin                                ⛔ role
├── /admin/financeiro
├── /admin/assinantes
├── /admin/creditos
├── /admin/geracoes
├── /admin/reembolsos
├── /admin/webhook-logs
├── /admin/alertas-fraude
├── /admin/auditoria-suspeitas
└── /admin/qa
```

### 2.4 Fluxos transversais

```
Compra de créditos
  Landing/Pacotes → [modal "Login necessário"] → /auth → /planos → checkout → webhook → créditos liberados

Geração (qualquer ferramenta)
  Upload → validação → configuração → prévia de custo → "Gerar"
    ├── sem login      → "Faça login"
    ├── sem créditos   → "Créditos insuficientes"
    ├── sucesso        → resultado → baixar / reusar / editar / salvar histórico
    └── falha          → mensagem + devolução automática de créditos

Reuso
  /historico → "Gerar Novamente" → carrega dados em /criar-video
```

---

## 3. Síntese comparativa de navegação

| Aspecto | Octuz | Lunvox |
|---|---|---|
| Modelo | Site + app no **mesmo domínio/Next.js** | **SPA** separada por rotas React Router |
| Entrada no app | Home "/" com cards | `/criar-video` como hub |
| Bloqueio | **Plano** (paywall rígido) | **Login** (ferramenta abre, geração bloqueia) |
| Descoberta de ferramentas | Sidebar + cards | Grid de ferramentas + tool dock |
| Workflow | 1 canvas | **2 canvases** (`/flow`, `/fluxo-2`) |
| Admin | não público | **9 subpáginas** |
| Mobile | barra inferior | barra inferior + painel `max-h-75vh` |
| Onboarding | direto para ferramenta | **assistente de modelos** guiado |
| Pós-geração | histórico | histórico + "reusar" + nuvem |
