# SEGURANÇA E CONFORMIDADE

> Segurança tratada como requisito de produto, não como fase final.

---

## 1. Modelo de ameaças (resumo)

| Ator | Objetivo | Vetor |
|---|---|---|
| Anônimo | abusar de créditos grátis | múltiplas contas, automação |
| Usuário autenticado | acessar dados de outra org | IDOR, manipulação de IDs |
| Usuário autenticado | não pagar | burlar webhook, replay |
| Usuário malicioso | gerar conteúdo ilegal | prompt, upload |
| Insider | desviar créditos/dados | admin sem auditoria |
| Provedor terceiro | vazar dados | webhook sem assinatura |
| Atacante externo | derrubar/invadir | DDoS, injeção, upload malicioso |

---

## 2. Autenticação

| Requisito | Implementação |
|---|---|
| Senha | Argon2id (ou bcrypt cost ≥ 12), política de comprimento mínimo 10 |
| Sessão | token opaco/rotativo, `httpOnly`, `Secure`, `SameSite=Lax`, expiração absoluta + inatividade |
| Verificação de e-mail | token de uso único, 24h |
| Reset de senha | token de uso único, 1h, invalida todas as sessões |
| OAuth | state + PKCE |
| MFA | TOTP para admin (obrigatório) e usuários (opcional) |
| Força bruta | rate limit por IP + por conta, backoff progressivo |
| Sessões ativas | listar e revogar em Configurações |
| Logout global | invalida todas as sessões |

**Nunca:** guardar senha reversível, logar senha/token, aceitar token em query string.

---

## 3. Autorização

- **RBAC** com papéis: `owner`, `admin`, `member`, `viewer`.
- Verificação **sempre no servidor**, em toda rota e toda query.
- Admin nunca é definido por e-mail no cliente (erro observado no Octuz).
- Policies por recurso: `can(user, 'asset:read', asset)`.
- **Multi-tenant:** `organization_id` vem da sessão, nunca do body/query.
- Teste obrigatório de isolamento: org A não lê/escreve recurso de org B.

### 3.1 Matriz de permissões (resumo)

| Permissão | owner | admin | member | viewer |
|---|---|---|---|---|
| Gerenciar cobrança | ✅ | ✅ | — | — |
| Convidar membros | ✅ | ✅ | — | — |
| Criar geração | ✅ | ✅ | ✅ | — |
| Ver biblioteca | ✅ | ✅ | ✅ | ✅ |
| Editar personagem | ✅ | ✅ | ✅ | — |
| Acessar admin global | ✅* | — | — | — |

\* admin global é papel de plataforma, separado do papel na org.

---

## 4. Validação e entrada

| Área | Regra |
|---|---|
| Body/query | Zod no servidor, sempre |
| IDs | UUID validado + verificação de pertencimento |
| Upload | MIME **real** (magic bytes), extensão, tamanho, dimensão, duração |
| Imagem | reprocessar (strip EXIF) antes de armazenar |
| Vídeo/áudio | validar container e codec |
| Prompt | limite de tamanho + moderação |
| Nome/descrição | limite + sanitização na renderização |
| URL externa | allowlist de domínios |

**Arquivos maliciosos:**
1. Upload em bucket temporário.
2. Antivírus/verificação.
3. Processamento em worker isolado (sem shell).
4. Só então move para bucket público/assinado.

---

## 5. Proteção contra abuso

| Controle | Detalhe |
|---|---|
| Rate limit | por IP, por usuário e por org; endpoints de geração mais rígidos |
| Quota | créditos + limite diário no plano gratuito |
| Device fingerprint | sinais leves, sem invadir privacidade |
| CAPTCHA | no cadastro e em ações sensíveis |
| Detecção de multi-conta | e-mail descartável, IP, padrão de uso |
| Moderação | 2 camadas (automática + revisão) |
| Bloqueio | shadowban de geração + fila de revisão |
| DDoS | proteção do provedor de borda (WAF/Cloudflare) |

---

## 6. Pagamentos

| Requisito | Implementação |
|---|---|
| Webhook | validação de assinatura de origem |
| Idempotência | `UNIQUE(gateway, event_id)` |
| Replay | rejeitar evento já processado |
| Estado | só liberar crédito com `paid`/`authorized` confirmado |
| Frontend | **nunca** decide pagamento aprovado |
| Conciliação | job diário compara gateway × banco |
| Estorno | registrado no ledger, com motivo |
| Chargeback | revoga acesso, congela saldo, registra |
| Segredos | rotação de chave, nunca no cliente |

---

## 7. Dados e privacidade (LGPD)

| Item | Decisão |
|---|---|
| Base legal | execução de contrato + legítimo interesse (antifraude) + consentimento (voz/imagem) |
| Minimização | coletar só o necessário |
| Retenção | definida por entidade (ver `BANCO_DE_DADOS.md`) |
| Direitos do titular | acesso, correção, exclusão, portabilidade |
| DPO | canal publicado e funcional |
| Subprocessadores | lista pública e atualizada |
| Transferência internacional | cláusulas contratuais |
| Incidente | plano de resposta + prazo de comunicação |
| DPIA | obrigatório para biometria (voz/rosto) |

**Consentimento para voz/rosto:**
1. Tela dedicada com texto claro.
2. Gravação de autorização (áudio/vídeo) ou aceite com prova.
3. Associação ao `character_id`.
4. Revogação = exclusão do material derivado.
5. Proibido criar identidade de pessoa real sem autorização.

---

## 8. Segredos e infraestrutura

| Item | Regra |
|---|---|
| Chaves de IA | secret manager/variáveis de ambiente do servidor |
| Chave de banco | nunca no cliente |
| `anon key` exposta | só se RLS estiver impecável (evitar depender disso) |
| Rotação | trimestral ou em incidente |
| Acesso a produção | SSO + MFA + menor privilégio |
| Banco | criptografia em repouso, backup criptografado |
| Backups | diário + teste de restauração mensal |
| Logs | sem PII, sem prompt completo por padrão |
| Ambientes | dev/staging/prod isolados, dados sintéticos em dev |

---

## 9. Cabeçalhos e aplicação

```
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
Content-Security-Policy: default-src 'self'; img-src 'self' https: data:; media-src 'self' https:; connect-src 'self' https:; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

- CSRF: token para mutações por cookie; `SameSite` + verificação de origem.
- CORS: allowlist explícita.
- Cookies: `httpOnly`, `Secure`, escopo de path correto.

---

## 10. Auditoria e observabilidade

| Evento | Registrado |
|---|---|
| Login/logout/falha | sim (IP, UA, resultado) |
| Alteração de crédito | sim (ator, valor, motivo, antes/depois) |
| Alteração de assinatura | sim |
| Ação admin | sim (obrigatório) |
| Geração bloqueada | sim (categoria, decisão) |
| Exportação de dados | sim |
| Exclusão de conta | sim |

Logs de auditoria são **append-only** e não editáveis pelo admin.

---

## 11. Resposta a incidentes

1. Detecção (alerta/monitoramento).
2. Contenção (revogar chaves, bloquear acesso).
3. Erradicação (corrigir causa).
4. Recuperação (restaurar, validar).
5. Comunicação (usuários + ANPD quando aplicável).
6. Post-mortem sem culpa + ação corretiva.

Contatos e prazos definidos em runbook próprio.

---

## 12. Checklist de segurança por fase

| Fase | Itens |
|---|---|
| F1 | auth, sessão, RBAC, RLS, headers, rate limit básico |
| F2 | webhook assinado, idempotência, auditoria financeira, MFA admin |
| F3 | upload seguro, moderação, isolamento de worker, quota |
| F4 | consentimento de imagem, retenção de biometria |
| F5 | consentimento de voz, revisão de conteúdo |
| F9 | pentest externo, teste de carga, DR, LGPD completa |
