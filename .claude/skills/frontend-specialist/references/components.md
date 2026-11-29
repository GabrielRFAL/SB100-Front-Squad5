# Catálogo de componentes

## Componentes de produto ativos

- `App`: shell e orquestração dos dois modos.
- `ChatHeader`: marca e status.
- `ChatInput`: formulário de pergunta.
- `ChatMessage`: mensagem (Markdown via `react-markdown` + `remark-gfm`), flag, referências e Dialog de chunks.
- `ResponseModeSelector`: seletor do modo de resposta, consumindo `useResponseMode()`.
- `Referencias`: lista expansível reutilizada.
- `EvaluatorChat`: formulário em lote, processamento, resultados e impressão.
- `UserProfileModal`: Dialog de classificação do perfil (em `user-profile/`).
- `SandboxApp`: ferramenta de desenvolvimento na rota `/sandbox` (em `sandbox/`), com visual escuro próprio; não é parte do produto.

## Primitivos ativos

`Button`, `Textarea`, `Card`, `Badge`, `Separator` e `Dialog`, apoiados por `cn`. Prefira esses wrappers quando seus contratos resolvem o caso e todas as dependências estão declaradas.

## Não ativos

`ChunksModal` duplica a experiência de chunks e tem lacunas de acessibilidade. `ImageWithFallback` e os demais wrappers UI não têm consumidores no grafo atual (inclusive `tabs` e `tooltip`, cujas dependências Radix estão declaradas). Antes de reutilizar qualquer um:

1. confirme se está alcançável e se não duplica componente ativo;
2. confira imports contra `package.json`;
3. cubra o comportamento com teste;
4. valide visual, teclado e responsividade.

Não remova componentes inativos incidentalmente; limpeza exige tarefa própria e confirmação de que não são reserva intencional.
