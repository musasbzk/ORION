# AUDITORIA — LUNVOX AI

> **Data da auditoria:** 16/11/2026
> **Método:** navegação real, árvore de acessibilidade, HTML público, análise de bundles Vite, rotas do React Router, tabelas Supabase e documentos legais.
> **Escopo:** landing completa, SPA do app (shell acessível), rotas administrativas declaradas, política comercial.
> **Marcação:** **[OBSERVADO]** · **[ANUNCIADO]** · **[INFERIDO]** · **[NÃO VERIFICADO]**

---

## 1. Identidade e posicionamento

| Item | Valor |
|---|---|
| Domínio | `lunvoxai.com` |
| Idioma | pt-BR |
| Title | "Lunvox – Crie Fotos e Vídeos Ultra-Realistas com IA" |
| Meta description **[OBSERVADO]** | "Lunvox é a plataforma profissional de geração e edição de fotos e vídeos com inteligência artificial. Crie conteúdo ultra-realista em segundos." |
| Promessa **[ANUNCIADO]** | "Tudo que você precisa para escalar. Uma plataforma. Infinitas possibilidades." |
| Público **[ANUNCIADO]** | Criadores de conteúdo, UGC, sellers TikTok Shop, social media |
| Contato | `suporte@lunvox.com`, WhatsApp +55 21 98689-5311 |
| Avaliação exibida | "4.9/5" (sem fonte do dado) |
| Tom visual | Dark, gradientes roxo/ciano, "glass", badges "NOVO", estética de produto premium |

**Posicionamento real:** estúdio de **foto/vídeo ultra-realista com personagem consistente** + ferramentas de comércio (TikTok Shop) + lipsync. A ênfase é "resultado pronto para postar", não automação de pipeline.

---

## 2. Stack técnica observada (reveladora)

| Camada | Evidência **[OBSERVADO]** | Conclusão |
|---|---|---|
| Build | `/assets/index-*.js`, `modulepreload`, `crossorigin` | **Vite** |
| UI | `ui-radix-*.js` | **Radix UI** + Tailwind |
| Dados | `query-*.js` | **TanStack Query** |
| Workflow | `flow-*.js` | **React Flow** |
| Gráficos | `charts-*.js` | Biblioteca de charts (admin) |
| Animação | `motion-*.js` | **Framer Motion** |
| Backend | `https://ofbyncvpksnpgklgsyzz.supabase.co` | **Supabase** (auth, DB, storage, realtime) |
| Origem do código | `https://lovable.dev` + `lova-fix-trigger.js` | **[INFERIDO forte]** app gerado/gerenciado via **Lovable** (AI app builder) |
| Roteamento | `react-router` com `path:"/..."` | SPA com code-splitting por rota |
| Analytics | `googletagmanager.com`, `google-analytics.com`, `td.doubleclick.net` | GA4 + Google Ads |
| Câmbio | `open.er-api.com` | Conversão de moeda em tempo real |
| App externo | `pic-to-dance.lovable.app` | **[INFERIDO]** motion/dance delegado a outro app Lovable |

**Consequência de engenharia:** por ser app Lovable, o código é funcional e rápido de iterar, mas tende a ter lógica de negócio no cliente, acoplamento ao Supabase e pouca cobertura de testes. O benchmark é de **produto e UX**, não de arquitetura.

---

## 3. Mapa de rotas (React Router, extraído do bundle)

| Rota | Papel | Acesso |
|---|---|---|
| `/` | Landing | público |
| `/landing` | Landing alternativa | público |
| `/auth` | Login/cadastro | público |
| `/forgot-password`, `/reset-password` | Recuperação de senha | público |
| `/planos` | Planos | **redireciona para `/auth`** se deslogado |
| `/criar-video` | Hub de criação (studio) | shell público, geração exige login |
| `/studio` | **redireciona para `/criar-video`** | — |
| `/ferramentas` | Catálogo de ferramentas | shell público |
| `/flow` | Workflow builder | shell público |
| `/fluxo-2` | Builder alternativo (v2) | shell público |
| `/tiktok-shop-video` | Studio TikTok Shop | shell público |
| `/lipsync` | Lip Sync Studio | shell público |
| `/gerador-audio` | Áudio/voz | shell público |
| `/avatares` | Meus avatares | shell público |
| `/historico` | Histórico de gerações | shell público |
| `/minha-nuvem` | Arquivos do usuário | shell público |
| `/conta` | Conta, assinatura, créditos | shell público |
| `/treinamento` | Lunvox Academy | público |
| `/biblioteca-prompts-animacao` | Prompts com preview em vídeo | público |
| `/afiliado` | Programa de afiliados | shell |
| `/r/:code` | Redirect de indicação | público |
| `/status-persistencia` | Status interno de persistência | shell |
| `/admin` | Painel admin | **redireciona para `/auth`** |
| `/admin/financeiro` | Financeiro | admin |
| `/admin/assinantes` | Assinantes | admin |
| `/admin/creditos` | Créditos | admin |
| `/admin/geracoes` | Gerações | admin |
| `/admin/reembolsos` | Reembolsos | admin |
| `/admin/webhook-logs` | Logs de webhook | admin |
| `/admin/alertas-fraude` | Alertas de fraude | admin |
| `/admin/auditoria-suspeitas` | Auditoria de suspeitas | admin |
| `/admin/qa` | QA | admin |
| `/termos`, `/privacidade` | Legal | público |
| `*` | NotFound | público |

`sitemap.xml` existe e lista apenas `/`, `/auth`, `/planos`.

---

## 4. Landing page — estrutura completa

1. **Header** — FERRAMENTAS, GALERIA, PLANOS, LOGIN, COMEÇAR.
2. **Hero** — "Tudo que você precisa para escalar"; vídeos de fundo; selos 4.9/5, uso comercial, seguro.
3. **GALERIA DE RESULTADOS** — "100% gerado por IA. Zero estúdio." grade de vídeos/imagens.
4. **Assistente de Modelos** — 3 passos (estilo → personalização → gerar 9:16 corpo inteiro).
5. **Biblioteca de Prompts** — "Milhares de prompts prontos" (UGC, TikTok Shop, moda).
6. **Motion Transfer** — foto + vídeo de referência = resultado (Kling 3.0 Pro, 2.6, DreamActor, Wan 2.2).
7. **Conteúdo Viral** — reels/shorts, lipsync, voz brasileira.
8. **TikTok Shop com IA** — produto + modelo = resultado.
9. **Áudio com IA** — voz realista, multilíngue, FX.
10. **Sync Engine V2** — lipsync descrito como mapeamento por fonemas.
11. **6 novas ferramentas** — Grok Imagine, Misturar no Editor, Estilo de Cabelo, Restaurar Imagem, Workflow, Persona Swap.
12. **Studio Universal** — 15 blocos técnicos → 1 prompt cinematográfico, preview em tempo real.
13. **Influencers Virtuais** — consistência de rosto.
14. **Lunvox Academy** — trilha de treinamento (11 módulos, maioria "EM BREVE").
15. **Modelos & Ferramentas** — catálogo com custo em créditos.
16. **PLANOS & PREÇOS** — 4 planos.
17. **Créditos extras** — 8 pacotes com descontos.
18. **FAQ** — 7 perguntas.
19. **CTA final** + footer + chat de suporte flutuante (WhatsApp).

---

## 5. Planos e créditos

| Plano | Preço | Créditos | Posicionamento |
|---|---|---|---|
| PRO | R$ 49,90/mês | 600 | "Acesso completo com velocidade padrão" |
| ELITE ⭐ | R$ 79,90/mês | 1.200 | "Geração mais rápida, prioridade média" |
| ULTRA | R$ 129,90/mês | 2.200 | + Workflow com Nodes, velocidade superior |
| MAX | R$ 199,90/mês | 3.500 | prioridade/velocidade máxima |

**Diferença estrutural:** o **Workflow com Nodes só existe do ULTRA para cima** — funcionalidade travada por plano, não só volume.

### 5.1 Pacotes de crédito (compra única)

| Pacote | De | Por | Créditos | R$/100 cr |
|---|---|---|---|---|
| Essencial | R$ 39 | R$ 39 | 500 | 7,80 |
| Criador (mais vendido) | R$ 101 | R$ 79 | 1.300 | 6,08 |
| Turbo Creator | R$ 140 | R$ 109 | 1.800 | 6,06 |
| Pro | R$ 218 | R$ 149 | 2.800 | 5,32 |
| Creator Pro | R$ 273 | R$ 191 | 3.500 | 5,46 |
| Escala | R$ 405 | R$ 249 | 5.200 | 4,79 |
| Studio Power | R$ 546 | R$ 355 | 7.000 | 5,07 |
| Mega Escala | R$ 936 | R$ 562 | 12.000 | 4,68 |

### 5.2 Custos por geração **[OBSERVADO na landing e no código]**

| Item | Custo |
|---|---|
| Kling 3.0 Pro | 40–55 cr/s |
| DreamActor | 15 cr/s |
| Wan 2.2 Motion | 15–25 cr/s |
| Grok Video | 15 cr/s |
| Vídeo Narrado (lipsync) | 180 cr |
| Restauração HD / 4K | 18 cr / 42 cr |
| Persona Swap / Try-on | 20 cr |
| Áudio ambiente no vídeo | +15 cr |
| Imagem (Nano Banana 2/Pro, Grok, ChatGPT 2) | variável por modelo |

> **Insight de precificação:** cobrança **por segundo** em vídeo é mais justa e mais defensável que preço fixo por vídeo. Aumenta a confiança e reduz reclamação.

---

## 6. Ferramentas do produto (inventário funcional)

### 6.1 Criar Vídeo / hub central (`/criar-video`)

Cards de entrada: Gerar Foto, TikTok Shop, Video Studio, Persona Swap, Motion Transfer, Vídeo Narrado, Studio Personalização (Studio Universal), Assistente de Modelos.

**Recursos observados na UI:**
- Upload por arrastar/soltar (imagem JPG/PNG até 50MB; vídeo MP4/WebM/MOV/AVI).
- Validações reais: formato inválido, arquivo grande, vídeo muito curto/longo, áudio muito longo.
- "Prévia da criação atual", "Ampliar/Reduzir controles", "Abrir/Recolher criação".
- "Resumo de Custo" / "Detalhes da cobrança" antes de gerar.
- Estados: "Iniciando motores de IA...", "Aguardando geração", "Sincronizando lipsync...", "Vídeo pronto!", "Salvo no Histórico".
- Erros com créditos devolvidos: "Servidor em manutenção. Tente novamente. Seus créditos foram devolvidos."
- Ações no resultado: Baixar, Editar esta foto, Reusar, Comparar (antes/depois), Salvar no Histórico.

**Modos identificados:** Texto→Imagem, Animação de Imagem, Copiar Movimento, Vídeo Narrado, Editar Imagem, Estilo de Cabelo, Mistura de Imagens (até 4 referências), Restauração/Upscale, Face Swap, Vestir com IA (try-on), TikTok Shop Foto/Vídeo, Gerador de Áudio.

### 6.2 Motion Transfer

- Entrada: imagem do personagem + vídeo de referência.
- Opções: orientação do personagem ("Auto (do vídeo)"), áudio do movimento ("MANTER ÁUDIO ORIGINAL"), nível de detalhamento, resolução.
- Motores: Wan 2.6/2.2 Motion, Kling, DreamActor.
- Prévia e resumo de custo; validação "imagem necessária".
- **[INFERIDO]** parte do fluxo pode delegar a `pic-to-dance.lovable.app`.

### 6.3 Lip Sync (`/lipsync`)

- Upload de vídeo + upload de áudio (2 etapas).
- Modo "Sincronia Inteligente (Recomendado)" com ajuste automático; presets de uso geral / natural.
- Estados: "Sync Engine Ready", "Lunvox Processing", "Lunvox Ready", "Vídeo renderizado com sucesso".
- Erros: "Não foi possível iniciar a geração", "Erro na renderização".

### 6.4 Áudio / Voz (`/gerador-audio`)

- Texto→voz, seleção de idioma, FX/trilha.
- Presets de voz com **nomes de pessoas reais** ("Cid Moreira", "Galvão Bueno", "São Cipriano", "Capitão Nascimento", "Narrador Propagandas", "Jeremy 2.0", "Waldo Morais").
- ⚠️ **Risco jurídico alto:** voz clonada/preset com nome de pessoa real sem autorização viola a própria política de uso aceitável e a LGPD (dado biométrico). **Não replicar.**

### 6.5 Avatares (`/avatares`)

- Enviar foto → salvar avatar; galeria; favoritos; renomear.
- Base para reutilização de personagem em outras ferramentas.

### 6.6 TikTok Shop (`/tiktok-shop-video`)

- Upload de foto da modelo + descrição do vídeo + modelo de IA + duração (6s/8s) + resolução.
- Integração com imagem vinda do Studio ("Imagem do Studio carregada como modelo").
- Prompt de exemplo: movimentos da modelo com o produto, cenário, estilo.
- Salva automaticamente no histórico.

### 6.7 Flow Builder (`/flow` e `/fluxo-2`)

**Nodes identificados [OBSERVADO]:**

| Node | Função |
|---|---|
| Gerar Imagem | Nano Banana 2 / Pro, estilos (cinematic, realistic, 3d, anime, cyberpunk, horror, fantasy, sci-fi, comics, sketch, architecture, product-design, minimal, vintage, pop-art, impressionist, vaporwave…) |
| Editar Imagem | Edição por prompt |
| Vestir IA | Try-on (modelo + roupa) |
| Vídeo Narrado | Imagem + áudio → lipsync |
| Persona Swap | Troca de rosto |
| Estilo Cabelo | Cor/penteado com preservação de identidade |
| Misturar Imagens | 2+ referências |
| TikTok Shop Foto | Produto + modelo |
| TikTok Shop Vídeo | Produto + modelo + movimento |
| Gerar Vídeo | Imagem→vídeo |
| Gerador de Áudio | Texto→voz |
| Animação Interativa | Imagem→vídeo com interação |
| Restauração | Upscale/restore |

**Comportamentos:** arrastar/conectar/duplicar blocos, "Conectado com sucesso", "Bloco posicionado", custo por bloco ("X créditos"), "Geração do bloco", cancelamento ("Nenhum crédito foi cobrado"), "Refund Workflow" em falha, painel lateral de configuração, tela cheia, mobile com painel inferior `max-h-[75vh]`, tratamento de performance (`Erro de performance detectado`), reconexão.

> **Comparação direta:** o FlowBuilder do Lunvox é mais **rico em tipos de node de imagem/vídeo pronta** (try-on, persona swap, TikTok Shop, cabelo) e menos **abstrato/genérico** que o do Octuz. O Octuz tem engine mais "de plataforma" (upload/prompt/agent + retomada), o Lunvox tem engine mais "de catálogo".

### 6.8 Studio Universal / Studio Personalização

- 15 blocos (personagem, etnia, estilo, cabelo, rosto, pele, corpo, roupas, cena, câmera, luz, composição, etc.).
- Gera prompt cinematográfico automático e preview em tempo real.
- Template Studio (`MdaTemplatesStudio`) com dezenas de presets: corpos ("Corpo Violão", "Plus Size", "Ampulheta"...), etnias, estilos ("Soft Girl", "Old Money", "Quiet Luxury", "Lolita Japonesa"), idades (18–35), aparências.
- ⚠️ Presets com aparência de 18 anos e forte conteúdo de corpo/etnia exigem revisão de política (risco de sexualização e estereótipo).

### 6.9 Histórico e Nuvem

- `/historico`: "Gerar Novamente", "Reutilizando item — os dados foram carregados na página de criação", download, "Editar Cabelo".
- `/minha-nuvem`: arquivos, copiar link, baixar, remover; datas localizadas.
- `/conta`: plano, "Renova em", "Gasto este mês", atividade recente, ações rápidas, política de reembolso inline.

---

## 7. Modelo de dados observado (tabelas Supabase)

Extraído das chamadas de cliente **[OBSERVADO]**:

`generation_history`, `user_avatars`, `user_subscriptions`, `plans`, `user_credits`, `credit_transactions`, `audit_logs`, `audio_generations`, `user_roles`, `profiles`, `preset_avatars`.

**Leitura:** o modelo é enxuto e centrado em usuário individual — **não há sinal de organizações/tenants**. Créditos e assinatura ficam em tabelas dedicadas, com transações e logs de auditoria. É um bom esqueleto, mas insuficiente para B2B/escala.

---

## 8. Painel administrativo

Rotas declaradas (todas atrás de auth + provável checagem de role):

- `/admin` — visão geral: "Gestão de Planos", "Status das Gerações", "Fluxo de Créditos", "Saúde da Operação", "Ver Monitor Completo".
- **Usuários:** buscar por e-mail, listar, ativar plano, editar datas, aumentar/diminuir/zerar créditos, editar permissões, alterar senha, alterar e-mail, banir permanentemente, excluir conta, bloqueios permanentes de IP.
- **Assinaturas:** ativar (com ou sem recarga de créditos), renovar, editar, cancelar (mantém créditos restantes).
- **Financeiro / Reembolsos / Webhook logs / Alertas de fraude / Auditoria de suspeitas / Gerações / QA.**
- Textos de confirmação explícitos ("Tem certeza que deseja zerar os créditos de…", "Esta ação é irreversível").

> Este é o **benchmark mais completo de operação** entre as duas referências: o admin pensa em fraude, webhook, reembolso e QA — não só em CRUD.

---

## 9. Créditos e pagamentos

- Custo exibido antes de gerar ("Resumo de Custo").
- Devolução automática em falha ("seus créditos foram devolvidos automaticamente").
- Compra bloqueada sem login ("Login necessário — Faça login para continuar com a compra").
- Assinatura mensal com renovação; sem plano gratuito.
- Não foi possível identificar o gateway de pagamento pelo frontend **[NÃO VERIFICADO]** — provavelmente via Edge Function/webhook (há página `webhook-logs` no admin).
- Programa de afiliados com link `/r/:code`.

---

## 10. Conformidade e riscos observados

| Achado | Gravidade | Observação |
|---|---|---|
| Presets de voz com nomes de pessoas reais | **Alta** | Risco de direito de imagem/voz, LGPD (biometria) e violação da própria política |
| Presets "18 anos" + foco em corpo/etnia | **Média/Alta** | Risco de conteúdo sexualizado e estereótipos; exige filtro e diretriz editorial |
| App gerado por Lovable | Média | Manutenibilidade, dívida técnica, lógica sensível no cliente |
| `anon key` Supabase no bundle | Média | Depende inteiramente de RLS correto |
| SEO fraco (SPA, sitemap com 3 URLs) | Baixa | Oportunidade nossa |
| "EM BREVE" em quase toda a Academy | Média | Promessa de valor não entregue gera churn |
| Avaliação "4.9/5" sem fonte | Baixa | Risco de publicidade enganosa |
| Pricing gated por login | Baixa | Atrito desnecessário (a landing já mostra preço) |

**[NÃO VERIFICADO]** Termos de uso e política de privacidade não puderam ser lidos integralmente por serem renderizados no cliente e dependerem de sessão/consentimento; a página `/termos` responde 200 mas entrega apenas o shell.

---

## 11. UX / Design observado

**Pontos fortes**
- Galeria de resultados como prova social visual — muito eficaz.
- Microcopy de estado muito boa ("Sincronizando lipsync...", "Bloco posicionado", "Nenhum crédito foi cobrado").
- Prévia de custo e devolução automática reduzem ansiedade de gasto.
- Tool dock com recolher/ampliar controles — bom para telas pequenas.
- Onboarding por "Assistente de Modelos" (sem escrever prompt) — excelente para não-técnicos.
- Afiliados + comunidade WhatsApp como motor de aquisição.

**Pontos fracos**
- Duas páginas de workflow (`/flow` e `/fluxo-2`) = produto fragmentado.
- Muitos "EM BREVE" visíveis.
- Copy exagerada em alguns pontos ("Sincronia Labial Perfeita", "Zero estúdio") sem ressalva.
- Falta de trial e de plano gratuito.
- Nenhuma menção a API pública ou integração com times.

---

## 12. Limitações desta auditoria

| Limitação | Impacto |
|---|---|
| Sem conta de teste | Não foi possível medir tempo de geração, qualidade real, nem fluxo de erro completo |
| Geração exige login | Estados de progresso e integração com créditos não foram exercitados de ponta a ponta |
| Gateway não identificado | Não é possível comparar taxas e meios de pagamento |
| Código minificado | Nomes de funções e módulos são parciais |
| Termos/privacidade não legíveis | Conformidade real não auditável |

---

## 13. O que absorver (e o que evitar)

**Absorver**
1. Galeria de resultados com filtro por ferramenta.
2. Cobrança por segundo em vídeo + prévia de custo por bloco.
3. Devolução automática e mensagens de erro que tranquilizam.
4. Assistente de modelo (formulário → prompt) sem exigir prompt técnico.
5. Studio Universal em blocos com preview do prompt final.
6. Admin com finanças, fraude, webhooks e QA.
7. Afiliados como canal de aquisição.

**Evitar**
1. Voz com nome de pessoa real.
2. Dois builders de workflow concorrentes.
3. "Em breve" em massa na Academy.
4. Dependência de app externo (pic-to-dance) no fluxo principal.
5. Lógica de negócio no cliente.
6. Pricing escondido atrás de login.
7. Promessa de "perfeição" sem qualificação.

---

## 14. Evidências

- `https://lunvoxai.com/` — landing completa, 4 planos, 8 pacotes, catálogo de modelos.
- `https://lunvoxai.com/auth` — login/cadastro Supabase.
- `https://lunvoxai.com/criar-video` — hub de criação (redireciona de `/studio`).
- `https://lunvoxai.com/planos` e `/admin` → redirect para `/auth`.
- Bundles: `/assets/index-FkvLEqNX.js` (rotas), `CriarVideo-*.js`, `FlowBuilder-*.js`, `Fluxo2-*.js`, `MdaTemplatesStudio-*.js`, `Admin-*.js`, `TikTokShopVideo-*.js`, `LipSyncStudio-*.js`.
- Tabelas: `generation_history`, `credit_transactions`, `user_subscriptions`, `audit_logs`, `user_roles`.
- `sitemap.xml` com 3 URLs; `robots.txt` liberado.
