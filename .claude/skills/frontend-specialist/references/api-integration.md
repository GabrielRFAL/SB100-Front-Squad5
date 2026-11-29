# Integração HTTP

## Configuração observada

`src/app/backend.ts` (`getBackendBaseUrl`) busca `/backend_url.json` com `cache: no-store`, aplica `trim` e usa `http://localhost:8000` em falha. Chat, avaliador e sandbox usam essa mesma resolução. Não existe variável de ambiente para a URL da API; `.env.example` declara apenas `VITE_ENABLE_SANDBOX`.

## Contratos observados

Todos os endpoints são `POST` com `Content-Type: application/json` e respondem em NDJSON (uma linha JSON por evento).

Chat padrão — `POST {base}/perguntar/stream` (`App.tsx`):

```json
{ "pergunta": "texto", "profile": "visitante", "response_mode": "deterministic" }
```

`profile` é um dos sete perfis de `user-profile/types.ts` (padrão `visitante`); `response_mode` é `deterministic | moderate | creative` (`response-mode/types.ts`). O backend define a temperatura a partir do modo.

Avaliador — `POST {base}/perguntar/avaliador/stream` (`EvaluatorChat.tsx`), uma requisição sequencial por par:

```json
{ "pergunta": "texto", "ground_truth": "texto", "profile": "visitante" }
```

Sandbox — `POST {base}/perguntar/stream` (`sandbox/client.ts`) com `{ pergunta, profile?, temperature }`, timeout, retry com backoff e cancelamento.

Eventos consumidos (campo `tipo`):

- `token`: `conteudo` (texto incremental da resposta).
- `metadata`: `chunks`, `referencias_principais` (o avaliador também aceita `refs_principais`/`referencias`) e `hallucination_flag`.
- `erro`: `mensagem` (avaliador).

`streaming.ts` (`readNdjsonStream`) é o parser testado; `App.tsx` ainda mantém um parser NDJSON próprio inline.

## Regras

- Não unifique formatos nem renomeie campos sem backend/documentação e autorização.
- Centralize apenas comportamento comprovadamente comum: resolução de base, URL, status/timeout, parse seguro e erros normalizados. Prefira reutilizar `readNdjsonStream` a criar novos parsers.
- Trate resposta como não confiável; valide arrays/objetos antes de acessar índices/propriedades.
- Não mostre body bruto de erro ao usuário nem registre dados sensíveis.
- Considere AbortController e política de retry idempotente; POST não deve ser repetido automaticamente sem avaliar efeitos.
- Teste URL com barra final, whitespace, arquivo ausente, HTTP não OK, JSON inválido, linha NDJSON parcial/inválida e mixed content/deploy HTTPS.
