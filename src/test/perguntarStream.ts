import { http, HttpResponse } from 'msw';

import { API_BASE_URL } from './server.ts';

// Fronteira de rede: public/backend_url.json é um arquivo estático servido junto com a SPA;
// aqui ele aponta para a origem onde os handlers da API respondem.
export const backendUrlHandler = http.get('*/backend_url.json', () =>
  HttpResponse.json({ backend_url: API_BASE_URL }),
);

type StreamEvent = Record<string, unknown>;

interface PerguntarStreamOptions {
  /**
   * Quando true, envia só o primeiro evento e segura o restante até release(),
   * para observar a interface no meio do streaming sem esperas fixas.
   */
  hold?: boolean;
}

/**
 * Simula POST /perguntar/stream (NDJSON: eventos `token` e `metadata`, contrato
 * consumido hoje pelo frontend — auditoria §4.2, ainda não confirmado pelo backend).
 */
export function perguntarStreamHandler(
  events: StreamEvent[],
  { hold = false }: PerguntarStreamOptions = {},
) {
  const requests: Array<Record<string, unknown>> = [];
  let release: () => void = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });

  const handler = http.post(`${API_BASE_URL}/perguntar/stream`, async ({ request }) => {
    requests.push((await request.json()) as Record<string, unknown>);
    const encoder = new TextEncoder();
    const lines = events.map((event) => `${JSON.stringify(event)}\n`);

    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        const [first, ...rest] = lines;
        if (first) controller.enqueue(encoder.encode(first));
        if (hold) await released;
        for (const line of rest) controller.enqueue(encoder.encode(line));
        controller.close();
      },
    });

    return new HttpResponse(body, { headers: { 'Content-Type': 'application/x-ndjson' } });
  });

  return { handler, requests, release: () => release() };
}
