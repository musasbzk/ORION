# TESTES E QUALIDADE

> Regra: **funcionalidade sem teste não está concluída.**

---

## 1. Pirâmide

```
        ▲  E2E (Playwright)        ~15%
       ▲▲  Integração (DB/API)     ~35%
     ▲▲▲▲  Unitário (regras)       ~50%
```

Ferramentas propostas: **Vitest** (unit/integration), **Playwright** (E2E), **Testcontainers** (Postgres/Redis), **MSW** (mock HTTP), **axe-core** (a11y).

---

## 2. Testes unitários — prioridade máxima

### 2.1 Créditos (crítico financeiro)
| Caso | Esperado |
|---|---|
| Reserva com saldo suficiente | saldo reduz, reserva `held` |
| Reserva sem saldo | erro `INSUFFICIENT_CREDITS`, nada alterado |
| Consumo após sucesso | `consume` registrado, reserva liberada |
| Estorno após falha | crédito devolvido, reserva liberada |
| Duas requisições concorrentes | apenas uma reserva válida |
| Idempotência (mesma key) | 1 lançamento, 2ª chamada retorna o mesmo |
| Expiração de bucket | consome o que expira primeiro |
| Saldo nunca negativo | constraint viola e transação reverte |

### 2.2 Custo e margem
| Caso | Esperado |
|---|---|
| `estimateCost` por modelo | valor exato conforme tabela |
| Modelo com custo em segundos | `duração × tarifa`, arredondado para cima |
| Margem abaixo do mínimo | bloqueio de venda / alerta |
| Versão de custo antiga | tarefa mantém versão de origem |

### 2.3 Permissões
| Caso | Esperado |
|---|---|
| viewer tenta criar | 403 |
| member tenta ver cobrança | 403 |
| admin de org A acessa org B | 0 resultados |
| admin global | acesso + log de auditoria |

### 2.4 Validação
- Schemas Zod: campos obrigatórios, limites, formatos.
- Upload: MIME falso, arquivo grande, extensão divergente.
- Prompt: tamanho, caracteres de controle.

---

## 3. Testes de integração

| Área | O que testar |
|---|---|
| Banco | migrations aplicam e revertem; constraints; RLS por tenant |
| Auth | cadastro, verificação, login, reset, revogação de sessão |
| Pagamentos | webhook assinado, duplicado, atrasado, inválido |
| Assinatura | criar, renovar, upgrade, downgrade, cancelar |
| Fila | enfileirar, processar, retry, dead-letter |
| Adaptadores IA | contrato com mock (request/response normalizados) |
| Storage | URL assinada, expiração, permissão |
| Admin | ações críticas geram auditoria |

### 3.1 Teste de contrato de adaptador (template)
Para cada provedor:
1. Payload de entrada válido → request no formato esperado (snapshot).
2. Resposta de sucesso → `TaskHandle` normalizado.
3. Resposta de erro 429 → `RATE_LIMIT`, retry agendado.
4. Erro de conteúdo → `CONTENT_BLOCKED` + estorno.
5. Webhook válido → transição de estado correta.
6. Webhook duplicado → ignorado.
7. Timeout → `TIMEOUT` + estorno.

> 1 teste real (sandbox, com custo controlado) por adaptador na aprovação da fase.

---

## 4. Testes E2E (Playwright)

| Fluxo | Passos |
|---|---|
| Cadastro | e-mail → verificação → onboarding → dashboard |
| Login | e-mail/senha e Google (mock) |
| Geração de imagem | upload/config → custo → gerar → progresso → resultado → download |
| Geração de vídeo | idem, com estado longo e cancelamento |
| Créditos insuficientes | tentativa → paywall → compra em sandbox → nova tentativa |
| Assinatura | checkout → webhook → créditos → status |
| Cancelamento | cancelar → acesso mantido até fim do ciclo |
| Biblioteca | filtrar, reusar, excluir |
| Personagem | criar → gerar → variação → reuso |
| Workflow | montar 3 nodes → executar → resultado → retomada |
| Admin | buscar usuário → ajustar crédito → auditoria registrada |
| Isolamento | usuário B não vê asset de A (via API) |

**Requisitos de E2E:**
- Rodar em CI com banco e fila efêmeros.
- Sem dependência de provedor real (mock) — exceto 1 suíte "smoke real" agendada.
- Screenshot em falha + trace.
- Testar em 2 viewports (desktop 1440, mobile 390).

---

## 5. Testes não funcionais

| Tipo | Meta |
|---|---|
| Performance de página | LCP < 2.5s (4G), INP < 200ms |
| API p95 | < 400ms (exceto geração) |
| Carga | 200 req/s de leitura, 20 gerações simultâneas |
| Acessibilidade | 0 violações críticas no axe |
| Segurança | ZAP baseline + pentest antes do lançamento |
| Resiliência | matar worker durante tarefa → retomada |
| Backup | restauração testada mensalmente |

---

## 6. Qualidade de código

| Item | Regra |
|---|---|
| TypeScript | `strict: true`, sem `any` implícito |
| Lint | ESLint + regras de import/ordem |
| Formatação | Prettier |
| Cobertura | ≥ 80% em `modules/credits`, `billing`, `auth` |
| Revisão | 1 aprovação mínima, 2 em código financeiro |
| CI | typecheck + lint + unit + integration + E2E (PR) |
| Migrations | revisadas manualmente, nunca automáticas em prod |

---

## 7. Matriz de testes por módulo

| Módulo | Unit | Integração | E2E | Manual |
|---|---|---|---|---|
| Auth | ✅ | ✅ | ✅ | — |
| Permissões/tenant | ✅ | ✅ | ✅ | — |
| Créditos | ✅✅ | ✅ | ✅ | — |
| Pagamentos | ✅ | ✅✅ | ✅ | sandbox |
| Imagem | ✅ | ✅ | ✅ | qualidade visual |
| Vídeo | ✅ | ✅ | ✅ | qualidade visual |
| Personagem | ✅ | ✅ | ✅ | consistência |
| Voz/Lipsync | ✅ | ✅ | ✅ | naturalidade |
| Workflow | ✅ | ✅ | ✅ | usabilidade do canvas |
| Admin | ✅ | ✅ | ✅ | — |
| Upload/Storage | ✅ | ✅ | ✅ | — |
| Moderação | ✅ | ✅ | — | amostragem |

---

## 8. Dados de teste

- **Nunca** usar dado real de usuário em dev.
- Fixtures versionadas: usuários, orgs, planos, assets pequenos.
- Provedores mockados com respostas gravadas (VCR) para estabilidade.
- Conta de sandbox separada por ambiente.

---

## 9. Definition of Done de teste

Uma entrega só passa se:
- [ ] Testes unitários das regras novas.
- [ ] Teste de integração do caminho de banco/fila.
- [ ] E2E do fluxo principal atualizado.
- [ ] Cobertura não caiu.
- [ ] Sem teste "skip" sem issue vinculada.
- [ ] CI verde.
