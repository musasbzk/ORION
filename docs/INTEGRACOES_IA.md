# INTEGRAÇÕES DE IA

> **Regra absoluta:** nenhuma API abaixo foi validada nesta fase. Todo adaptador deve ser implementado **somente após leitura da documentação oficial vigente** e teste em sandbox.
> Onde não há certeza, está marcado **[VALIDAR]**.

---

## 1. Estratégia

### 1.1 Não acoplar a um único fornecedor
As duas referências são frágeis nesse ponto: Octuz concentra em um proxy de agregador; Lunvox mistura provedores diretos e um app externo. O nosso desenho é:

```
Capacidade → 1 provedor primário + 1 secundário
             (troca por flag, sem mudar a UI)
```

### 1.2 Agregador vs direto

| Modelo | Prós | Contras | Uso recomendado |
|---|---|---|---|
| **Direto** (API oficial do dono do modelo) | melhor preço, contrato claro, suporte | muitas integrações, cada uma com seu formato | modelos core e alto volume |
| **Agregador** (Kie, fal, Replicate, Wavespeed) | 1 integração, catálogo amplo | margem embutida, menos controle, SLA do intermediário | modelos secundários, experimentação, long tail |
| **Self-hosted** (GPU própria) | custo marginal baixo em escala | operação e capital intensivos | só quando volume justificar |

**Decisão proposta:** começar com **agregador** para velocidade de catálogo + **direto** nos 2 modelos de maior volume (imagem e vídeo), migrando o resto conforme uso.

---

## 2. Capacidades e provedores candidatos

> Lista de **candidatos**, não de contratados. Todos exigem validação de: disponibilidade no Brasil, termos de uso comercial, política de conteúdo, limites de taxa, formato de webhook e custo por unidade.

### 2.1 Geração de imagem

| Provedor | Modelos | Pontos fortes | Pontos de atenção |
|---|---|---|---|
| Google (Gemini API / Imagen) | Imagen, Nano Banana (família Gemini Image) | qualidade, edição conversacional, referências | [VALIDAR] nomes de modelo e limites por versão |
| OpenAI | GPT Image (família) | instrução precisa, texto em imagem | custo por imagem, política de conteúdo |
| Black Forest Labs (FLUX) | FLUX | realismo, controle | licença comercial por variante |
| ByteDance (Volcano/Ark) | Seedream | custo, estética comercial | disponibilidade internacional [VALIDAR] |
| Alibaba | Qwen Image / Wan Image | custo | [VALIDAR] |
| xAI | Grok Imagine | estilo próprio | API e disponibilidade [VALIDAR] |
| Agregadores | fal, Replicate, Kie, Wavespeed | catálogo | margem e SLA |

**Escolha inicial proposta:** 1 direto (Google ou OpenAI) + 1 agregador.

### 2.2 Geração de vídeo

| Provedor | Modelos | Pontos fortes | Atenção |
|---|---|---|---|
| Google | Veo (família) | qualidade cinematográfica, áudio nativo em versões recentes | custo alto, fila, limites |
| Kuaishou | Kling (2.x/3.x), Motion Control | motion e realismo | API via parceiro [VALIDAR] |
| ByteDance | Seedance | custo/qualidade | [VALIDAR] |
| Alibaba | Wan (2.x/3.x) | open weights / custo | qualidade variável |
| Runway | Gen-4 e similares | controle de câmera | preço |
| Luma | Ray | estética | preço |
| MiniMax | Hailuo | movimento | [VALIDAR] |
| Agregadores | fal, Replicate, Wavespeed, Kie | catálogo | margem |

**Escolha inicial proposta:** 1 provedor direto com webhook (Google ou parceiro Kling) + 1 agregador de fallback.

### 2.3 Áudio / TTS

| Provedor | Pontos fortes | Atenção |
|---|---|---|
| ElevenLabs | naturalidade, multilíngue, clonagem | custo, política de clonagem, consentimento |
| OpenAI TTS | simples, bom custo | menos controle de emoção |
| Google Cloud TTS | vozes e SSML | voz "Google" reconhecível |
| Azure Speech | controle e idiomas | setup |
| PlayHT / Cartesia | qualidade e latência | [VALIDAR] |

**Regra de produto:** **nenhum preset com nome de pessoa real** (erro do Lunvox). Clonagem só com:
1. Termo de consentimento assinado no fluxo.
2. Áudio de prova ("eu, [nome], autorizo…").
3. Hash + retenção + exclusão sob solicitação.

### 2.4 Lip sync

| Provedor | Pontos fortes | Atenção |
|---|---|---|
| Sync.so (sync/lipsync) | especializado | [VALIDAR] preço/limites |
| HeyGen | avatar + lipsync | foco em avatar |
| D-ID | lipsync e avatar | preço |
| Kling / Veo (nativo em alguns modos) | menos integração | depende do modelo |
| Agregadores | fal/Replicate | catálogo |

### 2.5 Motion control / transfer

| Provedor | Pontos fortes | Atenção |
|---|---|---|
| Kling Motion Control | referência de movimento | disponibilidade via parceiro |
| Wan (Animate/Motion) | open weights | qualidade |
| DreamActor (ByteDance) | identidade + movimento | [VALIDAR] |
| Viggle / outros | nicho | termos |

### 2.6 Upscale / restauração

| Provedor | Pontos fortes |
|---|---|
| Topaz Labs | upscale imagem/vídeo |
| Real-ESRGAN (self-host) | custo marginal baixo |
| Magnific | qualidade estética |
| Agregadores | catálogo |

### 2.7 Moderação

| Item | Abordagem |
|---|---|
| Texto/prompt | classificador próprio + regras + lista de bloqueio |
| Imagem | classificador de nudez/violência + hash de conteúdo conhecido |
| Rosto | detecção de pessoa real + bloqueio de celebridade (lista) |
| Áudio | detecção de voz de terceiro (quando clonagem) |
| Revisão humana | fila `moderation_flags` com decisão auditada |

> Nenhuma moderação é 100%. O produto deve ter termos claros, canal de denúncia e remoção rápida.

---

## 3. Interface padronizada

```
AIProvider
 ├── capabilities: Capability[]
 ├── health(): 'ok' | 'degraded' | 'down'
 └── estimateCost(model, params): Credits

ImageProvider    → generate(), edit(), upscale()
VideoProvider    → imageToVideo(), textToVideo(), videoToVideo()
AudioProvider    → tts(), clone(consent), speechToText()
MotionProvider   → transfer()
LipSyncProvider  → sync()
```

**Contrato mínimo de todo adaptador:**
1. `validateInput` com schema Zod específico.
2. `mapParams` de domínio → payload do provedor (nunca vazar formato do provedor para a UI).
3. `submit` → `TaskHandle { externalId, pollAfterMs }`.
4. `poll` ou `parseWebhook`.
5. `normalizeResult` → `{ assets[], metadata }`.
6. `mapError` → código interno (`RATE_LIMIT`, `CONTENT_BLOCKED`, `INVALID_INPUT`, `PROVIDER_DOWN`, `TIMEOUT`, `QUOTA`).

**Teste de contrato obrigatório** para cada adaptador (ver `TESTES.md`).

---

## 4. Ficha obrigatória por provedor

Antes de integrar, preencher:

```yaml
provider: <nome>
capacidade: <imagem|video|audio|motion|lipsync|upscale>
api_base: <url>
auth: <api_key|oauth|signed>
modelos: [<ids reais>]
parametros: <lista com tipo e limites>
entradas: <formatos e tamanho maximo>
saidas: <formatos, resolucao, duracao>
limites: <rpm, concorrencia, fila>
custo: <por unidade, moeda, data da cotacao>
tempo_medio: <segundos por tipo>
webhook: <sim|nao, formato, assinatura>
erros: <codigos e significado>
politica_conteudo: <link>
uso_comercial: <permitido? restricoes>
retencao_dados: <prazo>
aprovado_por: <nome>
data_validacao: <data>
```

> Sem essa ficha preenchida, **o adaptador não entra em produção**.

---

## 5. Custos e margem

| Conceito | Fórmula |
|---|---|
| Custo do provedor | `custo_unitario × unidades` (segundos, imagens, caracteres) |
| Custo em créditos | `ceil(custo_provedor_em_brl / valor_do_credito)` + margem alvo |
| Margem por execução | `(receita_credito − custo_provedor) / receita_credito` |
| Alerta | margem < 35% → bloqueio de venda do modelo ou reprecificação |

**Tabela `ai_models.unit_cost` versionada** — quando o provedor muda preço, cria-se nova versão; tarefas em andamento mantêm a versão antiga.

---

## 6. Resiliência

| Cenário | Comportamento |
|---|---|
| 429 rate limit | backoff exponencial + jitter, reenfileirar |
| 5xx | retry até 3x, depois `FAILED` + estorno |
| Timeout | `TIMEOUT`, estorno, sugestão de tentar de novo |
| Conteúdo bloqueado | `CONTENT_BLOCKED`, **estorno automático**, mensagem neutra |
| Provedor down | circuit breaker + fallback para secundário (se compatível) |
| Resultado vazio | tratar como falha, nunca cobrar |
| Webhook duplicado | dedupe por `event_id` |
| Webhook atrasado | reconciliação por polling |

---

## 7. O que não faremos

1. Copiar endpoints ou fluxos das referências.
2. Integrar "API" que não existe ou que não tenha termos comerciais.
3. Usar scraping de marketplace como se fosse API oficial.
4. Prometer tempo de geração fixo.
5. Expor chave de provedor no cliente.
6. Cobrar do usuário quando o provedor falha ou bloqueia.

---

## 8. Checklist antes da Fase 3

- [ ] Escolher 1 provedor de imagem e 1 de vídeo.
- [ ] Criar conta, validar termos comerciais e limite de gasto.
- [ ] Rodar 20 gerações de teste e medir custo/tempo/qualidade.
- [ ] Preencher a ficha (§4) dos dois.
- [ ] Implementar contratos + mocks + 1 teste real por adaptador.
- [ ] Definir tabela de crédito inicial com margem ≥ 35%.
- [ ] Definir fallback e circuit breaker.

---

## 9. Fase 5 — catálogo implementado (NÃO validado ao vivo)

Fonte única: `src/modules/ai/phase5-models.ts`. Os caminhos abaixo vieram do
catálogo público do FAL e **não foram executados** contra a API real (não há
`FAL_KEY` neste ambiente). Cada linha carrega uma `verificationNote` exibida na
UI de ferramentas; ela só deve ser removida após teste real documentado.

| Ferramenta | Modelo FAL | Unidade de cobrança | Créditos | Verificar antes do uso comercial |
|---|---|---|---|---|
| Motion control | `fal-ai/kling-video/v1.6/standard/motion-control` | por segundo | 12 | nomes de `image_url`/`video_url`/`keep_original_sound`, duração máxima e áudio de saída |
| Lip sync | `fal-ai/sync-lipsync` | por execução (até 60 s) | 20 | campos de vídeo/áudio, limite de duração e comportamento com áudio longo |
| Voz (TTS) | `fal-ai/playht/tts/v3` | por 1.000 caracteres | 2 | catálogo real de vozes, idiomas suportados, faixa de `speed` e formato de saída |
| Inpainting | `fal-ai/flux-pro/v1/fill` | por imagem | 8 | formato da máscara (PNG P/B), resolução máxima |
| Upscale de vídeo | `fal-ai/topaz/upscale/video` | por segundo | 8 | limite de duração, `upscale_factor` aceito e resolução de saída |

### Regras aplicadas

- **Clonagem de voz** permanece `available: false` no catálogo: nenhum provedor
  foi validado e não simulamos resultado.
- O custo por segundo usa a duração real do vídeo quando o upload informa
  `durationSeconds`; sem isso, usa a duração assumida declarada no catálogo.
- O custo por caractere é arredondado por milhar (mínimo de uma unidade).
- Erros de validação e limites de upload acontecem **antes** de reservar
  créditos, no servidor.

### Checklist pendente (bloqueia "produção")

- [ ] Configurar `FAL_KEY` e executar 1 chamada real por modelo acima.
- [ ] Comparar custo real (USD) com os créditos cobrados e ajustar margem.
- [ ] Capturar um resultado de exemplo por modelo e anexar ao teste de contrato.
- [ ] Confirmar limites de duração/tamanho e remover `verificationNote`.
