# LEIA-ME — Documentação do Projeto ORION

> **Fase 0 concluída.** Nenhuma linha de código de produto foi escrita. Aguardando aprovação.

---

## 1. O que foi feito

Auditoria real das duas referências (navegação, rotas, bundles, documentos legais) e produção de 15 documentos de planejamento.

**Nada foi copiado.** Nenhum design, copy ou código das referências será reutilizado.

---

## 2. Ordem de leitura recomendada

### Para decidir (30 min)
1. Este arquivo.
2. `MATRIZ_COMPARATIVA_REFERENCIAS.md` — o que faz sentido construir.
3. `PLANO_DE_DESENVOLVIMENTO.md` §2 (MVP) e §11 (decisões).
4. `CUSTOS_E_RISCOS.md` §2 (unit economics).

### Para validar a investigação
5. `AUDITORIA_OCTUZ.md`
6. `AUDITORIA_LUNVOX.md`
7. `INVENTARIO_DE_FUNCIONALIDADES.md`
8. `MAPA_DE_NAVEGACAO.md`
9. `MAPA_DE_COMPONENTES.md`

### Para aprovar a técnica
10. `ARQUITETURA.md`
11. `BANCO_DE_DADOS.md`
12. `RLS.md`
13. `INTEGRACOES_IA.md`
14. `SEGURANCA.md`
15. `TESTES.md`
16. `DESIGN_SYSTEM.md`
17. `API_DOCUMENTATION.md`

---

## 3. Como ler as marcações

| Marca | Significado |
|---|---|
| **[OBSERVADO]** | confirmado em navegação, HTML, bundle ou rede |
| **[ANUNCIADO]** | apenas copy/marketing da plataforma |
| **[INFERIDO]** | conclusão a partir de evidência técnica |
| **[NÃO VERIFICADO]** | não foi possível confirmar |
| **[T]** / **[O]** / **[A]** / **[L]** / **[N]** | testado / observado / anunciado / bloqueado por login / não verificado |

**Nenhuma lacuna foi preenchida com invenção.** Onde não sabíamos, está escrito que não sabemos.

---

## 4. Sumário executivo

### O que as referências ensinam
- **Octuz** tem o melhor **motor de workflow** e o funil comercial mais agressivo, mas paywall rígido, admin frágil (e-mail hardcoded) e zero teste gratuito.
- **Lunvox** tem a melhor **UX de criação e operação** (admin com 9 módulos), mas dívida técnica (app gerado por Lovable), dois builders concorrentes e riscos jurídicos graves (vozes com nome de pessoa real, presets "18 anos").

### O que vamos construir
Uma terceira plataforma com:
- arquitetura própria, multi-tenant, com créditos auditáveis;
- um único workflow builder robusto;
- consistência de personagem com método declarado (sem prometer perfeição);
- custo transparente por segundo e por modelo;
- fila visível com ETA;
- plano gratuito real;
- governança de consentimento para voz/imagem.

### Números-chave
- **MVP:** Fases 1–3 (fundação, comercial, imagem+vídeo).
- **Esforço total estimado:** 81 semanas-dev (faixa 63–113).
- **Equipe de 1 dev:** 6–8 meses para o MVP.
- **Equipe de 4 devs + designer + QA:** 6–8 semanas para o MVP.
- **Margem alvo:** ≥ 45% no custo de IA por geração.

---

## 5. O que NÃO foi feito (de propósito)

- Nenhuma dependência instalada.
- Nenhum projeto de aplicação criado.
- Nenhuma alteração em projetos existentes.
- Nenhuma integração contratada.
- Nenhum dado de usuário coletado.

---

## 6. Próximo passo

Responder com:

> **"APROVADO, PODE COMEÇAR."**

E, se possível, responder às 14 decisões do `PLANO_DE_DESENVOLVIMENTO.md` §11 (ou autorizar as recomendações).

Ao receber a aprovação, inicio **somente a Fase 1** e entrego o relatório de fase com: o que foi construído, arquivos criados/alterados, testes executados e resultados.

---

## 7. Histórico de decisões

| Data | Decisão |
|---|---|
| 2026-11-16 | Fase 0 concluída; nenhum código escrito antes da aprovação |
| 2026-11-16 | Não reutilizar identidade visual/copy/código das referências |
| 2026-11-16 | Adotar multi-tenant desde o schema |
| 2026-11-16 | Rejeitar presets de voz com nomes de pessoas reais |
