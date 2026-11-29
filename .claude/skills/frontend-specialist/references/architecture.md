# Arquitetura do frontend

## Limite do sistema

SPA React sem roteador. O backend não está neste repositório; a única fronteira observada é HTTP para `/perguntar/stream` e `/perguntar/avaliador/stream`. `public/backend_url.json` fornece a base em runtime, com fallback localhost. `vercel.json` reescreve todas as rotas para `index.html`.

## Grafo ativo

`src/main.tsx` importa `src/styles/index.css` e escolhe a raiz pelo `pathname`:

- `/sandbox`: `SandboxApp` quando `isSandboxEnabled` (dev ou `VITE_ENABLE_SANDBOX=true`); caso contrário, a tela "Sandbox indisponível". Sem providers.
- Demais rotas: `UserProfileProvider` → `ResponseModeProvider` → `App`, em `StrictMode`.

`App` compõe:

- `ChatHeader` para marca/status.
- `ChatInput`, `ChatMessage` e `ResponseModeSelector` para o chat padrão.
- `EvaluatorChat` para avaliação em lote e relatório de impressão.
- `Referencias`, reutilizado por mensagens e avaliações.
- `UserProfileModal` (via `UserProfileProvider`) para classificação do perfil.
- Primitivos ativos em `components/ui`: `button`, `textarea`, `card`, `badge`, `separator`, `dialog` e `utils`.

## Módulos de domínio

- `backend.ts`: resolução da URL base.
- `streaming.ts`: parser NDJSON testado.
- `user-profile/`: árvore de decisão, persistência e contexto (ver `user-profile.md`).
- `response-mode/`: modos de resposta, persistência em `localStorage` (`sb100_response_mode`) e contexto React.
- `sandbox/`: config/validação, cliente com timeout/retry, logs JSON em memória e UI de desenvolvimento.

## Estado e fluxo

- Estado local React mais dois contextos (perfil e modo de resposta), ambos persistidos em `localStorage` com parsing defensivo e sincronização entre abas.
- `App` mantém mensagens, loading e URL; `EvaluatorChat` mantém entradas, processamento e resultados.
- Não há autenticação nem rotas protegidas; o perfil é preferência local, não autorização.

## Artefatos desconectados

Não presumir que são suportados apenas por existirem: `ChunksModal`, `figma/ImageWithFallback`, a maior parte de `components/ui`, `Template/template01.html`, `Template/relatorio.js`, `styles/theme.css`, `styles/tailwind.css`, `styles/fonts.css`. `Template/template.css` é usado somente na impressão.

## Direção de evolução

Faça extrações incrementais protegidas por testes: cliente HTTP compartilhado, uso de `readNdjsonStream` também em `App`, tipos/validação do contrato, geração segura de relatório e hooks de fluxo. Não introduza roteador ou estado global sem uma necessidade demonstrada.
