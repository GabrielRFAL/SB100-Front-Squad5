# SB100 Frontend

Interface web do Agente SB100, construída como uma SPA em React e TypeScript. A aplicação oferece chat científico com streaming, autenticação de usuários, histórico de conversas com janela de contexto, modo de avaliação em lote e classificação local do perfil do usuário no primeiro acesso.

## Como o frontend funciona

- `src/main.tsx` inicializa a aplicação e os providers (`UserProfileProvider`, `ResponseModeProvider`, `AuthProvider` e `ConversationsProvider`).
- `src/app/App.tsx` organiza o cabeçalho, a barra lateral retrátil/responsiva (`ConversationSidebar`) e os modos **Chat padrão** e **Chat avaliador**.
- **Chat padrão (`POST /perguntar/stream`)**: envia `pergunta`, `profile` e `response_mode` (`deterministic`, `moderate` ou `creative`, padrão `deterministic`). Quando autenticado, envia também `Authorization: Bearer <token>` e `conversa_id` (`null` na 1ª mensagem de uma nova conversa; nas mensagens seguintes reutiliza o `conversa_id` retornado no evento `metadata` para o backend manter a janela de contexto).
- **Chat avaliador (`POST /perguntar/avaliador/stream`)**: envia perguntas e respostas esperadas em lote, funcionando independentemente de login.
- **Autenticação e histórico**: o acesso é híbrido (o chat e o avaliador funcionam sem login; ao entrar ou criar conta, o histórico é salvo e sincronizado na barra lateral). O `access_token` JWT fica em `localStorage` na chave `sb100_auth_token`, validado no carregamento via `GET /auth/me`. Qualquer resposta `401` limpa a sessão local e abre o modal de login com aviso.
- **Perfil do usuário**: no primeiro acesso, `src/app/user-profile/` identifica o perfil por uma árvore de decisão. O resultado fica em `localStorage` (`user_profile`) e pode ser alterado pela opção **Alterar meu perfil**.
- **URL base do backend**: lida em runtime de `public/backend_url.json`. Se o arquivo estiver ausente ou inválido, o frontend utiliza `http://localhost:8000`.

O projeto não possui roteador nem backend próprio. A comunicação HTTP é centralizada em `src/app/api/http.ts` sobre a Fetch API.

## Integração com a API e origem dos dados exibidos

Todas as requisições montadas por `buildAuthHeaders` (`src/app/api/http.ts`) incluem:

- `Content-Type: application/json`
- `ngrok-skip-browser-warning: true`
- `Authorization: Bearer <access_token>` (quando o usuário está autenticado)

### Endpoints consumidos

- **Autenticação (`src/app/auth/authApi.ts`)**: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`.
- **Conversas (`src/app/conversations/conversationsApi.ts`)**: `GET /conversas`, `POST /conversas`, `GET /conversas/{conversa_id}`, `PATCH /conversas/{conversa_id}` (renomear), `DELETE /conversas/{conversa_id}` (excluir).
- **Chat e Avaliador**: `POST /perguntar/stream` (NDJSON) e `POST /perguntar/avaliador/stream` (NDJSON), lidos por `readNdjsonStream` (`src/app/streaming.ts`).

### De onde vêm e onde são extraídos os indicadores da resposta

Os indicadores exibidos abaixo de cada resposta do assistente **não são calculados no front-end** — eles vêm prontos do backend em dois pontos e são normalizados em `src/app/conversations/conversationsApi.ts`:

1. **Durante o streaming (`POST /perguntar/stream`)**: chegam no evento final NDJSON com `tipo: "metadata"` e são extraídos por `parseStreamMetadata`.
2. **Ao abrir uma conversa salva (`GET /conversas/{conversa_id}`)**: chegam nos itens de `mensagens[]` (`role: "assistant"`) e são mapeados por `mapApiMessagesToChatMessages`.

| Indicador na UI (`ChatMessage.tsx`) | Campo na API (stream `metadata` / histórico `mensagens[]`) | Como o front-end exibe |
| --- | --- | --- |
| Badge de alucinação | `hallucination_flag` (`0` ou `1`) | `0` → **Sem possível alucinação**; `1` → **Possível alucinação** |
| Badge de confiança | `confidence_score` (decimal `0..1`, ex.: `0.85`) | Converte com `Math.round(confidence_score * 100)` → **Confiança: 85%** |
| Badge de tempo | `latencias.total_s` (segundos, ex.: `20.8`) | Formata com 1 casa decimal → **20.8s** (o objeto `latencias` também preserva `vetorizacao_s`, `recuperacao_s`, `ttft_s`, `geracao_s`, `judge_s` e `metricas_s`) |
| Referências ABNT | `referencias_principais` (stream) / `referencias` (histórico) | Renderizado pelo componente `Referencias` |
| Trechos utilizados | `chunks` (stream) | Exibido no modal acionado pelo botão **Referências** |
| Conversa ativa | `conversa_id` (stream `metadata`) | Define `activeConversaId` e atualiza a lista na sidebar (`GET /conversas`) |

## Tecnologias principais

- React 18 e TypeScript
- Vite 5
- Tailwind CSS 3
- Radix UI
- Lucide React

## Pré-requisitos

- Node.js e npm instalados. O projeto não fixa uma versão em `engines`; o ambiente atual foi validado com Node.js 24.
- Backend compatível com o endpoint `/perguntar`, caso queira usar os chats.

## Executar localmente

Instale as dependências:

```bash
npm install
```

Configure `public/backend_url.json` com a URL base do backend, sem incluir `/perguntar`:

```json
{
  "backend_url": "http://localhost:8000"
}
```

Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

A aplicação ficará disponível em [http://localhost:4173](http://localhost:4173).

> A variável `VITE_API_BASE_URL` presente em `.env.example` ainda não é consumida pelo código. Atualmente, a configuração efetiva é `public/backend_url.json`.

## Build de produção

```bash
npm run build
npm run preview
```

O build é gerado em `dist/`, e o preview também usa a porta 4173 por padrão.

## Verificações

```bash
npm test
npm run type-check
npm run type-check:test
npm run lint
npm run format:check
npm run build
```

- `npm test`: roda `test:unit` e `test:ui`.
- `npm run test:unit`: testes unitários `*.test.ts` com o runner nativo do Node (cliente HTTP, autenticação, conversas/metadados de stream, parser NDJSON, modo de resposta, sandbox e árvore/persistência de perfil).
- `npm run test:ui`: testes de interface `*.test.tsx` com Vitest, jsdom, Testing Library e MSW (configuração em `vitest.config.ts` e `src/test/`).
- `npm run type-check` / `npm run type-check:test`: verificação TypeScript do grafo ativo da aplicação e dos testes.
- `npm run lint` / `npm run format:check`: ESLint e Prettier em modo de verificação. O código anterior à adoção dessas ferramentas ainda tem pendências.

### Teste E2E do perfil

O E2E usa Chrome DevTools sem dependências adicionais. Com a aplicação rodando em `127.0.0.1:4173`, inicie o Chrome headless com depuração na porta 9222 e execute:

```bash
npm run test:e2e
```

O script valida primeiro acesso, persistência, Visitante, reclassificação, dados inválidos, foco e viewport móvel. Por padrão, ele espera a aplicação em `http://127.0.0.1:4173/` e o Chrome DevTools em `http://127.0.0.1:9222`.

## Estrutura resumida

```text
src/
├── app/
│   ├── api/              # Cliente HTTP centralizado, headers (Bearer + ngrok) e tratamento global de 401
│   ├── auth/             # Serviço de auth, storage de token, validação, AuthContext e AuthModal
│   ├── conversations/    # Serviço de conversas, parser de metadata/histórico e ConversationsContext
│   ├── components/       # Chat, sidebar de conversas, avaliador e primitivos de interface
│   ├── response-mode/    # Seletor e persistência do modo de resposta
│   ├── sandbox/          # Ferramenta de desenvolvimento (/sandbox)
│   ├── user-profile/     # Árvore, persistência, contexto e modal de perfil
│   ├── backend.ts        # Resolução da URL base em runtime
│   ├── streaming.ts      # Parser NDJSON
│   └── App.tsx           # Shell principal
├── assets/               # Imagens da marca
├── styles/index.css      # Tailwind e estilos globais ativos
└── main.tsx              # Entrada da aplicação e providers
public/
└── backend_url.json      # URL do backend em runtime
```

Mais detalhes sobre a classificação estão em `USER_PROFILE_CLASSIFICATION_REPORT.md`.
