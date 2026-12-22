# MATRIZ COMPARATIVA DAS REFERÊNCIAS

> Base para decisão de produto. Compara **Octuz AI** e **Lunvox AI** e converte o resultado em decisões para a nossa plataforma.

---

## 1. Visão lado a lado

| Dimensão | Octuz AI | Lunvox AI | Vencedor |
|---|---|---|---|
| Proposta | Máquina de criativos + automação | Estúdio de foto/vídeo realista | Empate (ângulos distintos) |
| Público | Media buyer / seller / infoprodutor | Criador / UGC / seller | Empate |
| Stack | Next.js + Supabase + Cakto + Kie | Vite SPA + Supabase + Lovable | **Octuz** (arquitetura própria) |
| Entrada no produto | Paywall imediato | Login, depois paywall de crédito | **Lunvox** (menos atrito) |
| Ferramentas de imagem | 6–8 | 12+ | **Lunvox** |
| Ferramentas de vídeo | 6+ | 10+ | **Lunvox** |
| Motion control | Sim (Kling Motion) | Sim (3 motores) | **Lunvox** (opções) |
| Lipsync | Sim | Sim (motor dedicado + custo claro) | **Lunvox** |
| Consistência de personagem | Anunciada | Assistente + avatares | **Lunvox** (UX) |
| Workflow engine | **Motor forte** (nodes tipados, retomada, agent) | Editor rico, 2 versões, sem retomada | **Octuz** (engenharia) |
| Studio por blocos | Não | **Sim, 15 blocos** | **Lunvox** |
| Mineração de produtos | **Sim, com API** | Não | **Octuz** |
| Prompt library | Sim | Sim + preview em vídeo | **Lunvox** |
| Templates | Workflows prontos | Studio templates | Empate |
| Admin | Não público | **9 subpáginas (referência)** | **Lunvox** |
| Créditos | 4 planos | 4 planos + 8 pacotes | **Lunvox** (flexibilidade) |
| Cobrança por segundo | Não claro | **Sim** | **Lunvox** |
| Devolução automática | Sim (rotina 15 min) | Sim | Empate |
| Afiliados | Não | **Sim** | **Lunvox** |
| Onboarding | Cards + ferramenta | Assistente guiado | **Lunvox** |
| SEO | Só raiz indexável | SPA, 3 URLs | **Octuz** (marginal) |
| Legibilidade jurídica | Alta (políticas completas) | Baixa (não legível) | **Octuz** |
| Risco jurídico embutido | Baixo/médio | **Alto** (vozes reais, presets 18 anos) | **Octuz** |
| Qualidade de código | Própria, organizada | Gerada por IA | **Octuz** |
| Velocidade de iteração | Média | **Alta** | **Lunvox** |
| Dívida técnica | Média | Alta | **Octuz** |

---

## 2. Funcionalidades presentes nas duas

1. Texto→imagem
2. Imagem→imagem / edição por prompt
3. Texto/imagem→vídeo
4. Motion transfer
5. Lip sync
6. Texto→voz
7. Influencer/personagem virtual
8. Try-on (troca de roupa)
9. Troca de cabelo
10. Upscale / restauração
11. Persona/face swap
12. TikTok Shop (foto/vídeo)
13. Workflow visual por nodes
14. Biblioteca de prompts
15. Templates
16. Sistema de créditos
17. Assinatura mensal
18. Pacotes de crédito
19. Histórico de gerações
20. Multimodelo (agregação de provedores)

---

## 3. Exclusividades do Octuz

| # | Item | Valor | Complexidade |
|---|---|---|---|
| 1 | Mineração de produtos com API pública e alimentação contínua | Alto (topo de funil) | Média |
| 2 | Workflow com **retomada de tarefa** após reload | Alto (confiabilidade) | Alta |
| 3 | Node de **agente de IA** (roteiro/prompt) dentro do fluxo | Alto | Média |
| 4 | Simulador de consumo por plano | Alto (conversão) | Baixa |
| 5 | Comparativo de custo de assinaturas de terceiros | Médio (marketing) | Baixa |
| 6 | Planos anuais com desconto | Médio (caixa) | Baixa |
| 7 | Política de reembolso com limite de 20% | Médio (margem) | Baixa |
| 8 | Skin enhancer dedicado | Médio | Média |

---

## 4. Exclusividades do Lunvox

| # | Item | Valor | Complexidade |
|---|---|---|---|
| 1 | **Admin operacional completo** (financeiro, fraude, webhook, QA) | Muito alto | Alta |
| 2 | Studio Universal de 15 blocos com preview do prompt | Alto | Média |
| 3 | Assistente de Modelos (formulário → prompt) | Alto | Média |
| 4 | Cobrança por segundo em vídeo | Alto (confiança) | Média |
| 5 | 8 pacotes de crédito com desconto progressivo | Alto (ARPU) | Baixa |
| 6 | Programa de afiliados com `/r/:code` | Alto (aquisição) | Média |
| 7 | Biblioteca de prompts com preview em vídeo | Médio | Baixa |
| 8 | Galeria de resultados na landing | Alto (conversão) | Baixa |
| 9 | Painel de configuração em tela cheia no workflow | Médio | Baixa |
| 10 | Voice presets multilíngues | Médio (risco alto) | Média |
| 11 | Página de status de persistência | Baixo | Baixa |
| 12 | Duas versões de workflow (v1/v2) | Negativo | — |

---

## 5. Funcionalidades que devem ser combinadas

| Combinação | Origem | Racional |
|---|---|---|
| Motor de workflow do Octuz + catálogo de nodes do Lunvox | Octuz + Lunvox | Robustez de execução + riqueza de blocos prontos |
| Mineração do Octuz + TikTok Shop Studio do Lunvox | Octuz + Lunvox | Fecha o ciclo "descobrir produto → criar criativo" |
| Assistente de Modelos do Lunvox + Identity Manager próprio | Lunvox + novo | Onboarding fácil + consistência gerenciada |
| Admin do Lunvox + multi-tenant do nosso design | Lunvox + novo | Operação madura desde o dia 1 |
| Cobrança por segundo do Lunvox + devolução automática do Octuz | Ambos | Preço justo + confiança |
| Studio Universal (blocos) + Prompt Library + Templates | Lunvox + ambos | Reuso e velocidade |
| Simulador de consumo do Octuz + pacotes do Lunvox | Ambos | Conversão + expansão de receita |

---

## 6. Recursos que precisam ser melhorados (não copiar como está)

| Problema nas referências | Nossa decisão |
|---|---|
| Paywall sem trial (Octuz) | Plano gratuito com créditos limitados e marca d'água |
| Login para ver preço (Lunvox) | Preço sempre público |
| Dois workflows concorrentes (Lunvox) | Um único builder, versionado |
| Admin por e-mail hardcoded (Octuz) | RBAC no banco + policy no servidor |
| "Em breve" em massa (Lunvox) | Só publicar o que funciona; roadmap separado |
| Vozes com nome de pessoa real (Lunvox) | Apenas vozes sintéticas originais + clonagem consentida |
| Presets "18 anos" e foco corporal (Lunvox) | Diretriz editorial + filtros + revisão |
| Comparativo de preço sem fonte (Octuz) | Evitar ou citar fonte/data |
| Sem organizações/tenants | Multi-tenant desde o schema |
| Sem projetos | Projeto como unidade central |
| Sem API pública | API + webhooks (upgrade futuro) |
| Sem progresso real de fila | Fila com progresso, ETA e notificação |

---

## 7. Dependências externas identificadas

| Dependência | Onde | Risco |
|---|---|---|
| Supabase | Ambos | Alto (auth+DB+storage acoplados) |
| Kie.ai (agregador) | Octuz (inferido) | Alto (preço/disponibilidade) |
| Higgsfield (CDN/ativos) | Octuz | Médio |
| Cakto | Octuz | Médio (gateway BR) |
| Wavespeed / Replicate | Lunvox | Alto |
| Akool (face swap) | Lunvox | Médio |
| `pic-to-dance.lovable.app` | Lunvox | **Alto** (app de terceiro no fluxo principal) |
| Lovable | Lunvox | Alto (plataforma de build) |
| WhatsApp (suporte) | Ambos | Baixo |
| GA4 / PostHog / Pixel | Ambos | Baixo (privacidade) |

---

## 8. Complexidade técnica por módulo (nossa estimativa)

Escala: 1 (baixa) a 5 (muito alta).

| Módulo | Complexidade | Justificativa |
|---|---|---|
| Autenticação + RBAC | 2 | Padrão de mercado |
| Dashboard | 2 | Agregação de dados |
| Biblioteca de assets | 3 | Storage, variantes, CDN, quotas |
| Créditos | 4 | Atomicidade, idempotência, tipos de crédito |
| Assinaturas/pagamentos | 4 | Webhooks, estados, conciliação |
| Geração de imagem | 3 | Adaptadores + polling |
| Geração de vídeo | 4 | Custo, tempo, limites, storage |
| Motion control | 4 | Validação de vídeo, limites, duração |
| Voz/lipsync | 4 | Áudio, formatos, consentimento |
| Editor de imagem | 4 | Canvas, histórico, operações encadeadas |
| Identity Manager (personagem) | 5 | Consistência real entre modelos |
| Studio Universal | 3 | Configuração → prompt por adaptador |
| Workflow builder | 5 | DAG, execução, retomada, cancelamento |
| Fila/workers | 5 | Confiabilidade, backoff, órfãs |
| Admin | 3 | CRUD + auditoria + métricas |
| Mineração | 3 | Dados de terceiros, cache, rotulagem |
| Projetos | 2 | Organização |
| Segurança/compliance | 4 | Multi-tenant, LGPD, moderação |

---

## 9. Prioridade de desenvolvimento (matriz valor × esforço)

### Fazer primeiro (alto valor / esforço médio)
1. Fundação multi-tenant + auth + RBAC
2. Créditos com ledger atômico
3. Imagem texto→imagem (1 provedor) + biblioteca
4. Vídeo imagem→vídeo (1 provedor)
5. Dashboard + histórico
6. Admin mínimo (usuários, créditos, gerações)

### Fazer em seguida (alto valor / esforço alto)
7. Assinaturas + webhooks
8. Personagem + Identity Manager
9. Motion control
10. Voz + lipsync
11. Workflow builder (v1)
12. TikTok Shop Studio

### Depois (valor médio)
13. Studio Universal
14. Mineração
15. Templates/prompts curados
16. Afiliados
17. Editor de imagem avançado

### Por último (valor de nicho)
18. Upscale premium
19. Campanhas
20. API pública

---

## 10. Conclusão estratégica

Nenhuma das duas é um produto completo: **Octuz tem motor e funil, mas não tem trial nem operação madura; Lunvox tem UX e operação, mas dívida técnica, risco jurídico e escopo fragmentado.**

A terceira plataforma deve ser:

> **A única plataforma onde o criador descobre o produto, cria o personagem, gera o criativo, automatiza a produção e mede o gasto — com preço justo por segundo, estorno automático e governança de verdade.**

Diferenciais que nenhuma das duas entrega hoje:
1. **Plano gratuito real** com resultados utilizáveis.
2. **Projeto** como unidade central (produto → personagem → campanha).
3. **Custo projetado** e orçamento por projeto.
4. **Consistência de personagem declarada com método e limite** (sem prometer perfeição).
5. **Multi-tenant** para agências.
6. **Transparência de fila** (posição, ETA, notificação).
7. **Governança de consentimento** para voz/imagem.
8. **API e webhooks** para automação externa.
