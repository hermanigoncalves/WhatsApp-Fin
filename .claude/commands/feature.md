---
description: Ciclo planejar → executar → verificar para uma feature nova
argument-hint: <descrição da feature>
---

Feature: $ARGUMENTS

1. **Planejar.** Crie `docs/specs/<AAAA-MM-DD>-<slug>.md` a partir de `docs/specs/_modelo.md`.
   Liste as regras novas em `docs/regras.md` com ID. Mostre a spec e espere meu ok.
2. **Testes primeiro.** Escreva os testes com `[R-XXX]` no nome e confirme que falham.
3. **Executar.** Implemente em `src/features/<nome>/`, exportando só pelo `index.ts`.
4. **Verificar.** Rode `npm run verificar` e `npm run e2e` até passar. Depois chame o subagente
   `verificador` e só considere pronto com APROVADO.
5. Abra o PR seguindo `.github/pull_request_template.md`, com as evidências.
