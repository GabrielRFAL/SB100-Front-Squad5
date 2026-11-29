# Estratégia de testes e TDD

## Estado atual

- `npm test` usa o runner nativo do Node com remoção experimental de tipos para testes unitários `*.test.ts`.
- `npm run type-check` verifica o grafo ativo iniciado em `src/main.tsx` por `tsconfig.app.json`; componentes vendorizados desconectados permanecem fora desse grafo porque dependem de pacotes não declarados.
- `npm run test:e2e` executa o fluxo de perfil por Chrome DevTools, mas requer Vite em `127.0.0.1:4173` e Chrome headless com depuração em `127.0.0.1:9222`.
- Não há lint, coverage ou framework genérico para testes de componentes. `npm run build` não substitui o type-check.

## Ciclo obrigatório

1. Especificar resultado observável e nível de teste.
2. Escrever/alterar teste e executar para observar a falha esperada.
3. Implementar o mínimo.
4. Executar novamente; refatorar; rodar regressão proporcional.
5. Registrar comandos e resultados reais.

## Pirâmide sugerida quando autorizada

- Unitários: parsing/validação, configuração de URL, escaping/geração segura, utilidades.
- Componentes/integração: formulário, loading, erro, referências, lote parcial, foco/Dialog.
- E2E: chat com backend controlado, avaliação, navegação entre modos, relatório e viewports.
- Acessibilidade: queries semânticas + axe e verificação manual de teclado/leitor de tela.

Prioridade inicial: payload hostil na impressão, respostas malformadas, erros 4xx/5xx, dois formatos `/perguntar`, estado disabled/loading, igualdade/entrada vazia do lote e navegação por teclado.

Mocks são adequados para isolamento do fetch, mas não substituem um teste real de integração de contrato nem a verificação do DOM/janela de impressão. Se dependências forem necessárias, peça autorização; não simule a etapa red nem resultados.
