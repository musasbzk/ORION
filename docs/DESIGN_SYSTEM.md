# DESIGN SYSTEM

> Identidade própria. Inspiração de **qualidade** (Linear, Vercel, Stripe, Framer, Raycast), nunca de layout.
> Nada aqui copia paleta, tipografia ou componente das referências.

---

## 1. Personalidade visual

**Conceito:** *estúdio silencioso*.
A interface desaparece; o conteúdo do usuário é o protagonista. Superfícies neutras, um único acento quente, tipografia precisa, movimento mínimo.

| Atributo | Direção |
|---|---|
| Tom | profissional, calmo, preciso |
| Densidade | média (nem "dashboard apertado", nem "landing arejada") |
| Contraste | superfícies em camadas, não sombras pesadas |
| Acento | **âmbar/laranja queimado** (diferencia de violeta/roxo das duas referências) |
| Secundário | grafite azulado para dados |
| Movimento | 120–200ms, apenas para orientar |
| Ícones | linha 1.5px, 20/24px |
| Ilustração | mínima; usar o output do usuário como imagem |

---

## 2. Tokens

### 2.1 Cor — tema claro

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#FAF9F7` | fundo da aplicação |
| `--surface` | `#FFFFFF` | cards |
| `--surface-2` | `#F4F2EF` | área secundária |
| `--border` | `#E5E1DB` | bordas |
| `--text` | `#1A1917` | texto primário |
| `--text-muted` | `#6B6862` | secundário |
| `--accent` | `#C2410C` | ação primária |
| `--accent-hover` | `#9A3412` | hover |
| `--accent-soft` | `#FDEBE2` | fundo de destaque |
| `--success` | `#15803D` | sucesso |
| `--warning` | `#B45309` | atenção |
| `--danger` | `#B91C1C` | erro/destrutivo |
| `--info` | `#1D4ED8` | informativo |

### 2.2 Cor — tema escuro

| Token | Valor |
|---|---|
| `--bg` | `#0E0D0C` |
| `--surface` | `#171614` |
| `--surface-2` | `#1F1D1A` |
| `--border` | `#2E2B27` |
| `--text` | `#F5F3F0` |
| `--text-muted` | `#A39E97` |
| `--accent` | `#FB923C` |
| `--accent-hover` | `#FDBA74` |
| `--accent-soft` | `#2A1B12` |

### 2.3 Tipografia

| Token | Fonte | Tamanho/linha | Uso |
|---|---|---|---|
| `display` | Söhne/Inter Tight (fallback Inter) | 40/44, -0.02em | hero |
| `h1` | idem | 32/38 | título de página |
| `h2` | idem | 24/30 | seção |
| `h3` | idem | 19/26 | card |
| `body` | Inter | 15/24 | texto |
| `body-sm` | Inter | 13/20 | apoio |
| `caption` | Inter | 12/16 | metadados |
| `mono` | JetBrains Mono | 13/20 | custo, IDs, prompt |

> Números sempre com `font-variant-numeric: tabular-nums` (créditos, custos, tabelas).

### 2.4 Espaçamento (base 4)

`2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80`

### 2.5 Raio

| Token | Valor | Uso |
|---|---|---|
| `--radius-sm` | 6px | inputs, badges |
| `--radius-md` | 10px | botões, cards pequenos |
| `--radius-lg` | 14px | cards, modais |
| `--radius-xl` | 20px | painéis |
| `--radius-full` | 999px | pills, avatares |

### 2.6 Elevação

| Token | Valor |
|---|---|
| `--shadow-1` | `0 1px 2px rgba(0,0,0,.06)` |
| `--shadow-2` | `0 4px 12px rgba(0,0,0,.08)` |
| `--shadow-3` | `0 12px 32px rgba(0,0,0,.12)` |
| `--focus` | `0 0 0 2px var(--bg), 0 0 0 4px var(--accent)` |

### 2.7 Movimento

| Token | Valor |
|---|---|
| `--ease` | `cubic-bezier(.2,.8,.2,1)` |
| `--dur-fast` | `120ms` |
| `--dur` | `160ms` |
| `--dur-slow` | `240ms` |

Regra: respeitar `prefers-reduced-motion`. Nada de animação infinita decorativa em área de trabalho.

---

## 3. Componentes base (20)

| # | Componente | Estados obrigatórios |
|---|---|---|
| 1 | Button (primary/secondary/ghost/danger) | default, hover, active, focus, disabled, loading |
| 2 | Input | default, focus, error, disabled, with-prefix |
| 3 | Textarea (com contador) | idem + limite |
| 4 | Select | aberto, selecionado, desabilitado |
| 5 | Checkbox / Radio / Switch | on/off/disabled/focus |
| 6 | Slider | arrastando, valor, disabled |
| 7 | Tabs | ativa, hover, disabled |
| 8 | Badge / Chip | neutro, acento, sucesso, alerta, erro |
| 9 | Card | default, hover, selecionado, desabilitado |
| 10 | Modal / Dialog | default, confirm, destrutivo, loading |
| 11 | Drawer / Sheet | esquerda/direita/inferior (mobile) |
| 12 | Tooltip | 4 posições |
| 13 | Toast | sucesso, erro, info, com ação |
| 14 | Skeleton | texto, card, mídia |
| 15 | Empty state | com e sem ação |
| 16 | Table | header fixo, ordenação, seleção, vazio |
| 17 | Tabs de mídia / Preview | imagem, vídeo, áudio |
| 18 | Dropzone | vazio, arrastando, arquivo, erro |
| 19 | Stepper | 1..n, atual, concluído, erro |
| 20 | Avatar | imagem, iniciais, fallback |

### 3.1 Especificação de botão

| Variante | Fundo | Texto | Borda |
|---|---|---|---|
| Primary | `--accent` | `#FFF` | — |
| Secondary | `--surface` | `--text` | `--border` |
| Ghost | transparente | `--text-muted` | — |
| Danger | `--danger` | `#FFF` | — |

Alturas: `sm 32px`, `md 40px`, `lg 48px`. Ícone + texto com `gap 8px`. Loading mantém a largura.

---

## 4. Padrões de tela

### 4.1 App shell
- Sidebar 240px (expandida) / 64px (colapsada), persistida por usuário.
- Header 56px com breadcrumb, saldo de créditos, notificações, avatar.
- Área de conteúdo com `max-width` 1280px e padding 24px.
- Mobile: bottom nav 5 itens + sheet de "mais".

### 4.2 Página de ferramenta (padrão único para todas)
```
┌──────────────────────────────────────────────────────┐
│ Breadcrumb · Título · Descrição curta                │
├───────────────────────────┬──────────────────────────┤
│ Painel de configuração    │ Área de resultado        │
│ (form / blocos)           │ (preview + histórico)    │
│                           │                          │
│ Custo estimado            │ Ações: baixar/reusar     │
│ [Gerar]                   │                          │
└───────────────────────────┴──────────────────────────┘
```
Mobile: configuração em sheet inferior; resultado em tela cheia.

### 4.3 Card de ferramenta
- Ícone, título, descrição de 1 linha, badge de custo ("a partir de X cr").
- Hover eleva `--shadow-2` e mostra "Abrir →".

### 4.4 Estados de tarefa
| Estado | Cor | Texto |
|---|---|---|
| PENDING | muted | "Na fila" |
| QUEUED | muted | "Aguardando worker" |
| PROCESSING | acento | "Gerando…" + tempo |
| COMPLETED | success | "Pronto" |
| FAILED | danger | "Falhou — créditos devolvidos" |
| CANCELLED | muted | "Cancelado" |

---

## 5. Acessibilidade (não negociável)

- Contraste mínimo 4.5:1 em texto, 3:1 em UI.
- Foco visível em **todos** os interativos (`--focus`).
- Navegação por teclado no canvas de workflow: selecionar node, mover, conectar via teclado.
- Todo ícone-botão tem `aria-label`.
- Erros de formulário associados via `aria-describedby`.
- `prefers-reduced-motion` respeitado.
- Não usar cor como único indicador de estado.

---

## 6. Conteúdo e microcopy

| Situação | Ruim | Bom |
|---|---|---|
| Erro genérico | "Erro" | "Não foi possível gerar. Seus créditos foram devolvidos." |
| Custo | "55 créditos" | "55 créditos · ~R$ 3,40" |
| Fila | "Processando" | "Na fila — posição 2, ~40s" |
| Limite | "Inválido" | "Máximo 15s neste modelo. Reduza a duração ou troque de modelo." |
| Bloqueio | "Conteúdo proibido" | "O provedor bloqueou esta geração. Nenhum crédito foi cobrado." |

Regras de tom: direto, sem exclamação excessiva, sem "perfeito/garantido", sem promessa de resultado.

---

## 7. O que evitar (aprendizado das referências)

| Evitar | Por quê |
|---|---|
| 13 cores diferentes por tipo de node | ruído visual; usar 4 famílias + ícone |
| Glow/sombra colorida em excesso | cansa e envelhece rápido |
| Texto 10px em labels | ilegível em mobile |
| Gradiente como fundo de área de trabalho | prejudica preview de imagem |
| Vídeo de fundo no hero do app | distrai e pesa |
| "NOVO" em tudo | perde significado |
| Dois builders concorrentes | fragmenta o produto |

---

## 8. Entregáveis da Fase 1

1. `tokens.css` com variáveis e temas.
2. 20 componentes com stories (Storybook).
3. Página `/design-system` interna com todos os estados.
4. Checklist de acessibilidade automatizado (axe) no CI.
5. Guia de uso (do/don't) por componente.
