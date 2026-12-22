# MAPA DE COMPONENTES — REFERÊNCIAS

> Inventário de componentes de interface observados, agrupados por função. Serve como **referência de cobertura**, não como autorização para copiar design.
> Fonte: árvore de acessibilidade, classes utilitárias e strings de UI nos bundles.

---

## 1. Estrutura de página

### Octuz
| Componente | Descrição observada |
|---|---|
| `Header` fixo | Logo-botão, nav com 4 âncoras, CTA "Entrar" |
| `AppSidebar` colapsável | Ícones + labels, botão "Expandir menu", item ativo |
| `MobileBottomNav` | Início · Prompts · Histórico · Menu |
| `TopBar` do app | Avatar/`Menu da conta`, botão "Ativar plano" |
| `SectionHeading` | Eyebrow + título + subtítulo centrado |
| `HeroVideo` | Vídeo de fundo `/octuz-hero.mp4` |
| `Footer` | 4 colunas + legal |

### Lunvox
| Componente | Descrição observada |
|---|---|
| `Banner` promocional | Faixa de desconto de diamantes (40% OFF) |
| `AppHeader` | Nav + créditos + avatar |
| `MobileBottomNav` | INÍCIO · PLANOS · SUPORTE · ROLETA · NUVEM · CONTA |
| `ToolDock` | Dock lateral de ferramentas com recolher/ampliar |
| `AmbientBackground` | Fundo animado/plexus |
| `PlexusCanvas` | Canvas decorativo |
| `ChatWidget` | "Assistente de suporte" flutuante + WhatsApp |
| `AnnouncementRotator` | "Novidades" rotativas |

---

## 2. Entrada de dados

| Componente | Octuz | Lunvox |
|---|---|---|
| `FileDropzone` (arrastar/soltar) | — | ✅ "Arraste sua imagem aqui" |
| `UploadCard` com preview | ✅ (implícito) | ✅ "Trocar imagem" |
| `PromptTextarea` | ✅ | ✅ com contador (`prompt-limits`) |
| `Select` nativo estilizado | ✅ | ✅ Radix Select |
| `Slider` | — | ✅ (força de mistura, detalhamento) |
| `ToggleGroup` (Mensal/Anual) | ✅ | — |
| `SegmentedControl` (modelo) | ✅ | ✅ |
| `Stepper` numerado (1/2/3) | ✅ | ✅ |
| `ColorSwatchGrid` | — | ✅ (cores de cabelo com HEX) |
| `PresetChips` | ✅ (planos) | ✅ (estilos, modelos, durações) |
| `MultiImageSlots` | — | ✅ até 4 referências |

---

## 3. Feedback e estado

| Componente | Octuz | Lunvox |
|---|---|---|
| `Skeleton` de página inteira | ✅ spinner central | ✅ "Carregando..." + splash |
| `Toast` (sucesso/erro) | ✅ sonner (dark, bottom-right) | ✅ "Notifications (F8) / alt+T" |
| `InlineError` | ✅ | ✅ |
| `ProgressState` textual | ✅ ("Aguardando geração") | ✅ ("Sincronizando lipsync...") |
| `ProgressBar` | **[N]** | **[N]** |
| `EmptyState` | ✅ ("Suas gerações recentes") | ✅ ("Nenhum usuário encontrado" no admin) |
| `ConfirmDialog` destrutivo | ✅ (sair sem salvar) | ✅ ("Tem certeza que deseja zerar…") |
| `CreditWarning` | ✅ "Créditos insuficientes" | ✅ idem |
| `CostSummary` | ✅ "Custo em créditos antes de gerar" | ✅ "Resumo de Custo / Detalhes da cobrança" |
| `RefundNotice` | ✅ reembolso automático | ✅ "Seus créditos foram devolvidos" |
| `MaintenanceNotice` | — | ✅ "Servidor em manutenção" |
| `SensitiveContentNotice` | ✅ filtro do provedor | ✅ "Conteúdo sensível" |

---

## 4. Mídia

| Componente | Octuz | Lunvox |
|---|---|---|
| `ImagePreview` com zoom | ✅ | ✅ "Ampliar" |
| `VideoPreview` com play/pause | ✅ | ✅ |
| `BeforeAfterCompare` | ✅ (ANTES/DEPOIS) | ✅ "Comparar" / "Lado a Lado" |
| `GalleryGrid` (masonry) | ✅ (radar) | ✅ (galeria de resultados) |
| `ResultActions` | ✅ baixar/reusar | ✅ baixar/editar/reusar/salvar |
| `Carousel` de depoimentos | ✅ | — |
| `VideoPlayer` VTurb | ✅ (VSL) | — |

---

## 5. Workflow / canvas

| Componente | Octuz | Lunvox |
|---|---|---|
| Canvas pan/zoom | ✅ | ✅ React Flow |
| `NodeCard` com header colorido | ✅ (`!bg-amber-500`, `!bg-emerald-500`, `!bg-cyan-500`, `!bg-rose-500`) | ✅ (`from-amber-500/15`, `from-violet-500/15`, `from-sky-500/15`, `from-pink-500/15`, `from-emerald-500/15`, `from-cyan-500/15`, `from-rose-500/15`) |
| Handles de conexão | ✅ | ✅ |
| Painel lateral de configuração | ✅ | ✅ (+ tela cheia) |
| `NodeStatusBadge` | ✅ success/error | ✅ |
| `MiniMap`/controles | **[N]** | **[N]** |
| Execução por node ("Executar") | ✅ | ✅ |
| Cost badge por node | ✅ | ✅ "X créditos" |

---

## 6. Comercial

| Componente | Octuz | Lunvox |
|---|---|---|
| `PlanCard` (4 colunas) | ✅ com badge "MAIS VENDIDO" | ✅ com "⭐ MAIS POPULAR" |
| `BillingToggle` | ✅ Mensal/Anual -20% | — |
| `UsageSimulator` | ✅ (planos → qtd. de imagens/vídeos) | — |
| `CreditPackGrid` | — | ✅ 8 pacotes com % OFF |
| `PriceComparisonTable` | ✅ (concorrentes) | — |
| `TestimonialCard` | ✅ 12 pessoas | — |
| `FAQAccordion` | ✅ 7 | ✅ 7 |
| `AffiliateCard` | — | ✅ |
| `LoginGateModal` | ✅ | ✅ "Login necessário" |

---

## 7. Admin

| Componente | Lunvox |
|---|---|
| `UserSearchBar` | ✅ "Buscar Usuário por Email" |
| `UserTable` | ✅ |
| `UserDetailPanel` | ✅ dados de crédito, compras, última compra |
| `CreditAdjuster` | ✅ aumentar/diminuir/zerar |
| `SubscriptionPanel` | ✅ ativar/renovar/editar/cancelar |
| `RoleEditor` | ✅ "Editar Permissões" |
| `SecurityActions` | ✅ banir, bloquear IP, excluir conta, alterar e-mail/senha |
| `KpiCards` | ✅ "Usados este mês", "Gerações cobradas", "Créditos comprados" |
| `OpsHealthMonitor` | ✅ "Saúde da Operação" |
| `WebhookLogTable` | ✅ |
| `FraudAlertList` | ✅ |
| `Charts` | ✅ biblioteca de charts |

---

## 8. Design tokens observados (para calibrar, não copiar)

### Octuz
- Fundo app: `#0A0A0A`; tema: `#060608`.
- Superfícies: `#18181b` com borda `#27272a`; texto `#e4e4e7`.
- Radio: `rounded-[7px]`, `rounded-[14px]`, `rounded-lg`.
- Tipografia compacta (`text-[10px]`, `text-[11px]` para labels técnicos).
- Toast dark custom.

### Lunvox
- Paleta de acento: violeta `hsl(263 84% 58%)`, roxo `#7C3AED`, ciano `#22D3EE`, magenta `#D946EF`.
- Glass: `hsla(var(--card), 0.45)` + `blur(32px) saturate(180%)`.
- Bordas: `1px solid rgba(255,255,255,0.06)`.
- Sombras com glow colorido (`0 0 20px rgba(139,92,246,0.2)`).
- Animações: `cubic-bezier(0.22,1,0.36,1)`, `shimmer 3s`.
- Gradientes por tipo de node (13 cores distintas) — **excesso de codificação por cor**.

---

## 9. Componentes que faltam nas duas (oportunidade)

1. **Command palette** (⌘K) para pular direto a qualquer ferramenta.
2. **Barra de progresso real** com ETA e fila.
3. **Notificação de tarefa concluída** (in-app + e-mail/push).
4. **Comparador de versões** lado a lado com slider (não só "antes/depois" estático).
5. **Editor de canvas com seleção múltipla e agrupamento** (workflow).
6. **Histórico com diff de parâmetros** ("o que mudou desta vez").
7. **Biblioteca de personagens com árvore de variações** (não só galeria).
8. **Compartilhamento com permissão** (link público/privado por projeto).
9. **Onboarding contextual** (tour por ferramenta).
10. **Painel de custo projetado** (quanto vou gastar este mês no ritmo atual).
11. **Modo "rascunho"** que não consome créditos até o usuário confirmar.
12. **Acessibilidade de verdade**: foco visível, navegação por teclado no canvas, ARIA nos nodes.
