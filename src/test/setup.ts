import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';

import { server } from './server.ts';

// API do navegador ausente no jsdom: App.tsx chama scrollIntoView ao receber mensagens.
// O stub não altera comportamento observável; só evita o TypeError do ambiente de teste.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}

// Fronteira de rede: toda requisição não prevista em um handler faz o teste falhar.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

afterEach(() => {
  cleanup();
  server.resetHandlers();
  window.localStorage.clear();
});

afterAll(() => server.close());
