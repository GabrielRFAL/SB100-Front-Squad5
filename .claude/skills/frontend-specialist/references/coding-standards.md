# Padrões de código

- Componentes funcionais, props e retornos tipados; nomes de componentes em PascalCase e funções/estado em camelCase.
- Centralize modelos compartilhados de request/response quando tocar mais de um consumidor; não mantenha novas cópias de `Chunk`.
- Trate JSON como `unknown` no boundary e converta/valide antes da UI. Evite `any` e coerções que ocultem contrato inválido.
- Mantenha lógica de transporte/configuração fora de componentes quando a tarefa já exigir tocar os dois fluxos; preserve o formato externo.
- Prefira composição e extrações pequenas. Um componente novo deve ter responsabilidade clara e consumidor real.
- Use `cn`/CVA nos primitivos com variantes; em componentes de produto, preserve as convenções locais e evite strings duplicadas quando virarem um padrão real.
- Use chaves estáveis de domínio; não escolha índice quando itens podem mudar de ordem.
- Erros para usuário devem ser seguros e acionáveis; detalhes técnicos ficam apenas em diagnóstico controlado.
- Comente decisões não óbvias, não traduza o código linha a linha em comentários.
- Atualize a referência correspondente quando mudar arquitetura, stack, contrato, componente fundamental ou padrão visual.
