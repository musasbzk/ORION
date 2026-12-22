# INVENTÁRIO DE FUNCIONALIDADES

> Classificação obrigatória por item:
> **[T]** testada/observada em uso · **[O]** observada na interface, não executada · **[A]** apenas anunciada (copy) · **[L]** depende de login/plano (bloqueada) · **[N]** não verificada.
> As duas referências não foram executadas com conta real; portanto a maior parte é **[O]/[A]/[L]**.

---

## 1. Geração de imagem

| Funcionalidade | Octuz | Lunvox | Evidência | Modelos citados |
|---|---|---|---|---|
| Texto → imagem | **[O]** | **[O]** | cards + rotas | Grok Imagine, Nano Banana 2/Pro, ChatGPT 2 (GPT-Image), Seedream, Qwen Image, Flux |
| Imagem → imagem | **[A]** | **[O]** | "Mistura de Imagens", "Editar Imagem" | Nano Banana, Grok, ChatGPT 2 |
| Edição por prompt | **[O]** `/editar-imagem` | **[O]** | node "Editar Imagem" | Nano Banana |
| Múltiplas referências | **[A]** | **[O]** (até 4) | "Mistura de Imagens — até 4 referências" | — |
| Imagem realista / fotográfica | **[O]** | **[O]** | catálogo de estilos | — |
| Imagem de produto | **[A]** | **[O]** (TikTok Shop foto) | — | — |
| Imagem publicitária | **[A]** | **[O]** | — | — |
| Geração de personagem | **[O]** | **[O]** | "Assistente de Modelos", "Influencers" | — |
| Upscale / restauração | **[O]** `/upscale` | **[O]** | 18 cr HD / 42 cr 4K | Topaz (Octuz), Crystal (Lunvox) |
| Skin enhancer | **[A]** | **[N]** | bloco dedicado no Octuz | — |
| Troca de roupa (try-on) | **[A]** | **[O]** | "Vestir com IA" | — |
| Troca de cabelo | **[A]** | **[O]** | "Estilos de Cabelos", 12+ estilos | — |
| Remoção de fundo | **[N]** | **[N]** | não localizado explicitamente | — |
| Remoção de objetos | **[N]** | **[N]** | não localizado | — |
| Expansão de imagem (outpainting) | **[N]** | **[N]** | não localizado | — |

---

## 2. Geração de vídeo

| Funcionalidade | Octuz | Lunvox | Observações |
|---|---|---|---|
| Texto → vídeo | **[A]** | **[O]** | Lunvox prioriza imagem→vídeo |
| Imagem → vídeo | **[O]** `/gerar-video` | **[O]** "Animação Interativa" | até 1080p; 6–15s |
| Vídeo → vídeo | **[A]** | **[A]** | não verificado |
| Animação de personagem | **[A]** | **[O]** | — |
| Vídeo publicitário / produto | **[A]** | **[O]** | TikTok Shop Studio |
| Vídeo para redes (9:16) | **[A]** | **[O]** | "Reels e Shorts" |
| Duração configurável | **[N]** | **[O]** (6s/8s no TikTok Shop; até 15s) | — |
| Proporção/resolução | **[N]** | **[O]** (1080p, 720p, 4K) | — |
| Movimento de câmera | **[A]** | **[O]** (Studio Universal) | — |
| Upscale de vídeo | **[A]** | **[O]** | Topaz (Octuz) |
| Áudio ambiente opcional | **[N]** | **[O]** (+15 cr) | — |

---

## 3. Motion / transferência de movimento

| Item | Octuz | Lunvox |
|---|---|---|
| Rota | `/motion` | `/criar-video` → Motion Transfer |
| Entrada imagem | **[O]** | **[O]** |
| Entrada vídeo referência | **[O]** | **[O]** |
| Seleção de modelo | **[O]** (Kling 2.6/3.0 Motion) | **[O]** (Wan 2.2/2.6, Kling, DreamActor) |
| Orientação do personagem | **[O]** no engine | **[O]** "Auto (do vídeo)" |
| Manter áudio original | **[N]** | **[O]** |
| Nível de detalhamento | **[N]** | **[O]** |
| Custo por segundo | **[INFERIDO]** (~55 cr/vídeo) | **[O]** 15–55 cr/s |
| Cancelamento | **[O]** | **[O]** ("Nenhum crédito foi cobrado") |

---

## 4. Áudio e voz

| Item | Octuz | Lunvox |
|---|---|---|
| Texto → voz | **[O]** "Gerar Áudio" | **[O]** `/gerador-audio` |
| Narração para VSL | **[A]** | **[O]** |
| Idiomas | **[A]** "voz brasileira natural" | **[O]** PT + 50 idiomas |
| Velocidade/entonação | **[N]** | **[O]** |
| Efeitos/trilha | **[N]** | **[O]** "Efeitos FX" |
| Clonagem de voz | **[N]** | **[N]** (presets com nomes reais) |
| Lip sync | **[O]** | **[O]** `/lipsync`, "Vídeo Narrado" |
| Custo lipsync | **[N]** | **[O]** 180 cr |

> **Decisão de produto recomendada:** clonagem de voz **somente com consentimento verificável** (gravação de autorização + hash + retenção). Nunca presets nomeados com pessoas reais.

---

## 5. Personagens e consistência

| Item | Octuz | Lunvox |
|---|---|---|
| Criação de personagem | **[O]** "Influencers IA" | **[O]** Assistente de Modelos |
| Nome/descrição | **[N]** | **[O]** renomear avatar |
| Aparência (cabelo, olhos, pele, corpo) | **[N]** | **[O]** dezenas de presets |
| Roupas/acessórios | **[N]** | **[O]** |
| Personalidade | **[A]** | **[A]** |
| Voz | **[A]** | **[O]** presets |
| Referências auxiliares | **[A]** | **[O]** avatares salvos |
| Consistência entre gerações | **[A]** "mantém o rosto" | **[A]** "rostos consistentes" |
| Mecanismo de consistência | **[N]** | **[N]** |
| Biblioteca de personagens | **[A]** | **[O]** `/avatares` com favoritos |
| Duplicar/editar/excluir | **[N]** | **[O]** |

> ⚠️ Nenhuma das duas documenta **como** a consistência é obtida. Não prometer "consistência perfeita"; implementar referência de imagem + embeddings/adapter + QA visual.

---

## 6. Workflow

| Item | Octuz | Lunvox |
|---|---|---|
| Editor visual | **[O]** | **[O]** (React Flow) |
| Quantidade de builders | 1 | **2** (`/flow`, `/fluxo-2`) |
| Nodes | upload, prompt, promptGen, imageGen, imageEdit, video, motion, upscale, agent | gerar imagem, editar, vestir, vídeo narrado, persona swap, cabelo, misturar, TikTok foto/vídeo, áudio, vídeo, animação, restauração |
| Custo por node | **[O]** | **[O]** |
| Custo total | **[O]** | **[O]** "Prévia de custo" |
| Execução assíncrona | **[O]** | **[O]** |
| Retomada | **[O]** localStorage | **[N]** |
| Cancelamento | **[N]** | **[O]** |
| Estorno em falha | **[A]** | **[O]** "Refund Workflow" |
| Templates | **[A]** "+10 workflows" | **[N]** (templates de studio) |
| Duplicar node | **[N]** | **[O]** |

---

## 7. Conteúdo e comércio

| Item | Octuz | Lunvox |
|---|---|---|
| Mineração de produtos | **[O]** `/api/landing-products` | **[N]** |
| Mineração de virais | **[A]** | **[N]** |
| Radar com gráfico | **[O]** ("curva ilustrativa") | **[N]** |
| TikTok Shop foto | **[A]** | **[O]** |
| TikTok Shop vídeo | **[A]** | **[O]** |
| Roteiro comercial | **[A]** | **[A]** |
| CTA / narração | **[A]** | **[O]** |
| Biblioteca de campanhas | **[N]** | **[N]** |
| Biblioteca de prompts | **[O]** `/prompts` | **[O]** `/biblioteca-prompts-animacao` |
| Prompts com preview em vídeo | **[N]** | **[O]** |
| Templates | **[A]** | **[O]** (Studio) |
| Projetos | **[N]** | **[N]** |

---

## 8. Conta, créditos e cobrança

| Item | Octuz | Lunvox |
|---|---|---|
| Saldo de créditos | **[O]** sidebar | **[O]** header "0 créditos" |
| Créditos hoje / total | **[N]** | **[O]** |
| Histórico de consumo | **[A]** | **[O]** `/conta` |
| Planos | 4 | 4 |
| Pacotes de crédito | **[A]** | **[O]** 8 pacotes |
| Anual com desconto | **[O]** -20% | **[N]** (só mensal) |
| Trial / grátis | **não** | "Grátis" no header (30 cr?) — **[N]** |
| Programa de afiliados | **[N]** | **[O]** `/afiliado` + `/r/:code` |
| Reembolso automático em falha | **[O]** (15 min) | **[O]** |
| Política de reembolso | **[O]** 7 dias/<20% | **[N]** |
| Gateway | Cakto **[O]** | **[N]** |

---

## 9. Administração

| Item | Octuz | Lunvox |
|---|---|---|
| Painel próprio | **[N]** | **[O]** 9 subpáginas |
| Usuários | **[N]** | **[O]** buscar, banir, excluir, senha, e-mail |
| Permissões/roles | **[N]** | **[O]** `user_roles` |
| Créditos manuais | **[N]** | **[O]** aumentar/diminuir/zerar |
| Planos/assinaturas | **[N]** | **[O]** ativar/renovar/editar/cancelar |
| Financeiro | **[N]** | **[O]** |
| Reembolsos | **[N]** | **[O]** |
| Webhooks | **[N]** | **[O]** logs |
| Fraude | **[N]** | **[O]** alertas + auditoria |
| QA | **[N]** | **[O]** |

---

## 10. Resumo quantitativo (funcionalidades distintas identificadas)

| Categoria | Itens mapeados |
|---|---|
| Imagem | 15 |
| Vídeo | 11 |
| Motion | 8 |
| Áudio/voz | 8 |
| Personagem | 11 |
| Workflow | 13 |
| Conteúdo/comércio | 11 |
| Conta/cobrança | 13 |
| Admin | 10 |
| **Total** | **100** |
