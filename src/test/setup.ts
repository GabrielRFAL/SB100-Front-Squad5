import '@testing-library/jest-dom/vitest';

import { transferableAbortController } from 'node:util';

import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { server } from './server.ts';

// API do navegador ausente no jsdom: App.tsx chama scrollIntoView ao receber mensagens.
// O stub não altera comportamento observável; só evita o TypeError do ambiente de teste.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}

// Incompatibilidade do ambiente de teste: no Vitest + jsdom, AbortController vem do jsdom,
// mas fetch/Request vêm do Node (undici), que rejeita sinais de outra implementação
// ("Expected signal to be an instance of AbortSignal"). No navegador os dois são da mesma
// implementação. Este envoltório só traduz o sinal do jsdom para um sinal nativo que
// acompanha o cancelamento original; a requisição segue para o MSW sem outra alteração.
const NativeAbortSignal = transferableAbortController().signal.constructor;
let interceptedFetch: typeof fetch | undefined;

function fetchWithNativeSignal(input: RequestInfo | URL, init?: RequestInit) {
  const signal = init?.signal;
  if (!interceptedFetch) throw new Error('fetch de teste usado antes do server.listen().');
  if (!signal || signal instanceof NativeAbortSignal) return interceptedFetch(input, init);

  const nativeController = transferableAbortController();
  if (signal.aborted) {
    nativeController.abort(signal.reason);
  } else {
    signal.addEventListener('abort', () => nativeController.abort(signal.reason), { once: true });
  }
  return interceptedFetch(input, { ...init, signal: nativeController.signal });
}

// Fronteira de rede: toda requisição não prevista em um handler faz o teste falhar.
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
  interceptedFetch = globalThis.fetch;
  globalThis.fetch = fetchWithNativeSignal;
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  window.localStorage.clear();
});

afterAll(() => {
  if (interceptedFetch) globalThis.fetch = interceptedFetch;
  server.close();
});
