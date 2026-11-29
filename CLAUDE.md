# Instruções do repositório — SB100 Frontend

SPA React 18 + TypeScript (strict) + Vite 5 + Tailwind CSS 3 do Agente SB100. Sem roteador nem backend próprio; a única fronteira externa é HTTP para `/perguntar/*`.

## Skill obrigatória

- Carregue a skill `frontend-specialist` (`.claude/skills/frontend-specialist/`) no início de **qualquer** tarefa pedida neste repositório, sem exceção: código, testes, documentação, configuração, dependências, git, deploy, auditorias ou perguntas sobre o projeto. Também pode ser invocada com `/frontend-specialist`.
- Leia somente as referências indicadas pela skill para o tipo de trabalho atual.

## Regras operacionais

- Preserve os contratos atuais com `/perguntar/stream` e `/perguntar/avaliador/stream` até que uma mudança de backend seja explicitamente autorizada e coordenada.
- Para comportamento verificável, siga o ciclo TDD definido pela skill. Não declare testes, lint, type-check ou build aprovados sem executá-los.
- Não execute `updateNgrokUrl.js` sem autorização explícita: o script grava `public/backend_url.json`, cria commit e envia para `origin/main`. O comando está bloqueado em `.claude/settings.json`.
- Não exponha URLs privadas, tokens ou conteúdo sensível de respostas da API em logs ou relatórios. `public/backend_url.json` contém a URL pública atual do backend: não a reproduza em relatórios.
- Commits e pushes só quando solicitados. Trabalhe em branch de feature; `main` é a branch principal.

## Comandos declarados

| Objetivo | Comando |
|---|---|
| Desenvolvimento (porta 4173) | `npm run dev` |
| Testes unitários (`node --test`, `src/**/*.test.ts`) | `npm test` |
| Type-check do grafo ativo | `npm run type-check` |
| Build de produção | `npm run build` |
| Preview do build | `npm run preview` |
| E2E do perfil (requer Vite em `127.0.0.1:4173` e Chrome headless com depuração em `127.0.0.1:9222`) | `npm run test:e2e` |

Não há script de lint nem framework de testes de componentes; consulte a skill antes de introduzir essa infraestrutura ou instalar dependências.

## Documentação relacionada

- `README.md`: visão geral e execução local.
- `Documentacao_Sandbox.md`: rota `/sandbox`, flag `VITE_ENABLE_SANDBOX` e deploy na Vercel.
