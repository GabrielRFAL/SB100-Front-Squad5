# Performance e segurança

## Performance

- Estabeleça baseline com build, bundle e Lighthouse antes de otimizar.
- Considere lazy loading de `EvaluatorChat` por ser uma fronteira de modo; confirme ganho.
- O histórico cresce sem limite: medir conversas longas antes de memoização/virtualização.
- Otimize/deduplique imagens apenas preservando qualidade da marca; forneça dimensões para reduzir layout shift.
- Reuse uma resolução de backend/cliente; evite buscas repetidas, mas respeite a necessidade atual de endpoint mutável.
- Avaliação sequencial pode ser requisito do serviço; não paralelize sem conhecer rate limit/carga/ordem.

## Segurança

- Nunca interpole pergunta, resposta, referência, arquivo ou erro em HTML. Prefira React/DOM com `textContent`.
- Trate todos os dados de API/usuário como não confiáveis, inclusive URLs.
- Exiba mensagens de erro estáveis e seguras; não inclua response body bruto.
- Variáveis `VITE_*` e arquivos em `public/` são públicos no cliente; nunca armazenar segredo neles.
- Se autenticação for adicionada, não invente armazenamento de token; modele ameaça, expiração, CSRF/XSS e contrato do backend.
- Não use dependências sem pin/lock e auditoria; o lockfile não é versionado (está no `.gitignore`), o que impede afirmar segurança transitiva dos builds remotos.
- Débitos conhecidos: o relatório de impressão do `EvaluatorChat` interpola pergunta, ground truth e referências sem escape em `document.write`; `App` exibe o body bruto de erros HTTP na mensagem do chat. Corrija-os com teste antes de ampliar esses fluxos.
- `updateNgrokUrl.js` tem efeitos de commit/push e deve ser tratado como automação privilegiada, fora da verificação comum.
