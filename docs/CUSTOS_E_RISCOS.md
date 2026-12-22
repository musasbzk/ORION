# CUSTOS, UNIT ECONOMICS E RISCOS

> **Aviso:** todos os valores são **estimativas de planejamento**, não cotações. Preços de provedores de IA mudam com frequência e devem ser validados na Fase 3.
> Câmbio de referência: **USD 1 = R$ 5,40** (usar cotação real no momento da decisão).

---

## 1. Estrutura de custo

```
Custo total = Infra fixa + Custo variável de IA + Gateway + Suporte + Pessoas
Receita     = Assinaturas + Pacotes de crédito − Reembolsos − Chargebacks
Margem      = (Receita − Custo variável) / Receita
```

---

## 2. Custo variável de IA (a variável que decide o negócio)

### 2.1 Faixas de referência de mercado (ordem de grandeza)

| Capacidade | Unidade | Faixa típica (USD) | Observação |
|---|---|---|---|
| Imagem (qualidade média) | por imagem | US$ 0,01–0,05 | modelos econômicos |
| Imagem (qualidade topo) | por imagem | US$ 0,04–0,15 | modelos premium |
| Edição de imagem | por edição | US$ 0,02–0,10 | depende de referências |
| Vídeo 5s (econômico) | por vídeo | US$ 0,20–0,60 | 720p, modelo barato |
| Vídeo 5s (premium) | por vídeo | US$ 0,60–2,50 | 1080p, modelo topo |
| Motion control 5s | por vídeo | US$ 0,50–2,00 | + validação de vídeo |
| TTS | por 1k caracteres | US$ 0,02–0,30 | premium = mais caro |
| Lip sync | por minuto | US$ 0,10–0,80 | — |
| Upscale imagem | por imagem | US$ 0,01–0,10 | — |
| Upscale vídeo | por segundo | US$ 0,01–0,05 | — |
| LLM (roteiro/agente) | por 1k tokens | US$ 0,0005–0,03 | depende do modelo |

> Estas faixas existem para **modelar**, não para contratar. O custo real por modelo precisa ser medido com 20 execuções de teste.

### 2.2 Custo por "pacote de valor" (exemplo de modelagem)

Premissas: crédito vendido a **R$ 0,05**; câmbio 5,40.

| Entrega | Custo provedor (USD) | Custo em R$ | Créditos necessários | Receita em créditos | Margem |
|---|---|---|---|---|---|
| 1 imagem média | 0,03 | 0,16 | 4 | R$ 0,20 | 19% ⚠️ |
| 1 imagem premium | 0,10 | 0,54 | 12 | R$ 0,60 | 10% ⚠️ |
| Vídeo 5s econômico | 0,40 | 2,16 | 45 | R$ 2,25 | 4% ⚠️ |
| Vídeo 5s premium | 1,20 | 6,48 | 135 | R$ 6,75 | 4% ⚠️ |
| TTS 1k caracteres | 0,10 | 0,54 | 12 | R$ 0,60 | 10% ⚠️ |
| Lip sync 30s | 0,30 | 1,62 | 34 | R$ 1,70 | 5% ⚠️ |

**Conclusão dura:** com crédito a R$ 0,05, **a margem é insuficiente**. É exatamente por isso que as referências cobram por segundo e por modelo, com preços diferentes.

### 2.3 Modelo de precificação recomendado

Em vez de "1 crédito universal", usar **créditos com custo variável por modelo**:

```
créditos = ceil( (custo_provedor_brl / valor_do_credito) / (1 − margem_alvo) )
```

Com `margem_alvo = 45%` e `valor_do_credito = R$ 0,05`:

| Entrega | Custo R$ | Fórmula | Créditos | Preço efetivo | Margem |
|---|---|---|---|---|---|
| Imagem média | 0,16 | 0,16/0,05/0,55 = 5,8 | 6 | R$ 0,30 | 47% |
| Imagem premium | 0,54 | 19,6 | 20 | R$ 1,00 | 46% |
| Vídeo 5s econômico | 2,16 | 78,5 | 79 | R$ 3,95 | 45% |
| Vídeo 5s premium | 6,48 | 235,6 | 236 | R$ 11,80 | 45% |
| TTS 1k | 0,54 | 19,6 | 20 | R$ 1,00 | 46% |

**Implicação de produto:** o card deve mostrar **custo em créditos e equivalente em R$** antes de gerar. Isso é mais honesto que as duas referências.

---

## 3. Planos propostos (rascunho sujeito a aprovação)

| Plano | Preço/mês | Créditos | Custo de IA presumido | Margem bruta alvo |
|---|---|---|---|---|
| Free | R$ 0 | 40 (único) | R$ 1,50 | — (aquisição) |
| Starter | R$ 39 | 800 | ≤ R$ 16 | ≥ 58% |
| Pro | R$ 89 | 2.000 | ≤ R$ 40 | ≥ 55% |
| Studio | R$ 189 | 4.800 | ≤ R$ 100 | ≥ 47% |
| Agency | R$ 399 | 12.000 | ≤ R$ 260 | ≥ 35% |

+ pacotes avulsos com desconto progressivo (5% a 22%).

> Premissa: 1 crédito ≈ R$ 0,049 no Starter e ≈ R$ 0,033 no Agency. O desconto por volume acompanha a queda de custo.

---

## 4. Infra fixa (mensal)

| Item | 100 usuários | 1.000 usuários | 10.000 usuários |
|---|---|---|---|
| App hosting | US$ 20 | US$ 100 | US$ 400 |
| Postgres | US$ 25 | US$ 100 | US$ 600 |
| Redis/fila | US$ 10 | US$ 40 | US$ 200 |
| Storage+CDN | US$ 20 | US$ 120 | US$ 800 |
| Workers | US$ 40 | US$ 200 | US$ 1.200 |
| Monitoramento | US$ 0 | US$ 80 | US$ 300 |
| E-mail | US$ 10 | US$ 40 | US$ 150 |
| **Total infra** | **US$ 125** | **US$ 680** | **US$ 3.650** |
| **Em R$** | ~R$ 675 | ~R$ 3.672 | ~R$ 19.710 |

Equipe, jurídico, contabilidade e marketing **não estão incluídos**.

---

## 5. Ponto de equilíbrio (exemplo)

Cenário: 1.000 usuários, 12% pagantes, ticket médio R$ 79.

| Item | Valor |
|---|---|
| Receita mensal | 120 × R$ 79 = **R$ 9.480** |
| Infra | R$ 3.672 |
| IA (40% da receita) | R$ 3.792 |
| Gateway (~4%) | R$ 379 |
| **Margem de contribuição** | **R$ 1.637 (17%)** |

> Com 17% antes de pessoas, o negócio **não se paga** com equipe. Conclusões:
> 1. Precisa de ticket maior ou custo de IA menor.
> 2. O plano gratuito deve ser bem limitado.
> 3. O foco inicial deve ser **vídeo premium**, onde o valor percebido é maior.

---

## 6. Riscos financeiros

| Risco | Impacto | Mitigação |
|---|---|---|
| Custo de vídeo sobe | margem negativa | reprecificação automática + limite por plano |
| Free tier abusado | custo sem receita | 40 créditos + limite diário + verificação |
| Chargeback | perda + taxa | antifraude, entrega clara, suporte rápido |
| Reembolso acima do previsto | caixa | política clara, ledger rastreável |
| Câmbio (USD) | custo variável | preço em R$ com margem de segurança |
| Concorrente com preço predatório | churn | diferenciação por qualidade e governança |

---

## 7. Riscos técnicos e de produto

| # | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | Consistência de personagem abaixo da promessa | Alta | Alto | medir similaridade, comunicar limite, retoque |
| R2 | Provedor descontinua modelo | Média | Alto | 2 provedores por capacidade |
| R3 | Fila travada | Média | Alto | heartbeat, reconciliação, admin |
| R4 | Webhook duplicado | Média | Alto | idempotência |
| R5 | Vazamento entre tenants | Baixa | Crítico | RLS + testes |
| R6 | Conteúdo ilegal | Média | Crítico | moderação + termos + remoção |
| R7 | Direito de imagem/voz | Média | Alto | consentimento verificável |
| R8 | Complexidade do workflow | Alta | Alto | v1 simples, evoluir |
| R9 | Dívida de design system | Média | Médio | tokens + revisão |
| R10 | Escopo crescente | Alta | Alto | fases fechadas + aprovação |
| R11 | Dependência de um gateway | Baixa | Médio | abstração |
| R12 | Spam de contas | Alta | Médio | verificação + limites |

---

## 8. Riscos jurídicos e de reputação

| Tema | Risco | Política recomendada |
|---|---|---|
| Deepfake | crime/CDC | proibir pessoa real sem consentimento, bloquear celebridades |
| Voz clonada | direito de personalidade | consentimento gravado + revogação |
| Menores | crime | 18+ estrito, detecção e banimento |
| Conteúdo sexual | termos de provedor | filtro + revisão |
| Marcas | violação | alertar e remover sob denúncia |
| Publicidade enganosa | CDC/CONAR | não prometer "perfeito", não simular métricas |
| LGPD | sanção ANPD | DPIA, retenção, DPO, incidentes |
| Direitos autorais | notificação | canal de takedown |

---

## 9. O que fazer antes de investir mais

1. Medir custo real de 20 imagens e 10 vídeos em 2 provedores.
2. Validar disposição a pagar com 10 entrevistas (não com achismo).
3. Rodar landing de pré-venda com checkout real (mesmo sem produto completo).
4. Definir teto mensal de gasto com IA antes de abrir cadastro.
5. Só contratar infra maior após 100 usuários ativos semanais.
