import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ApiError,
  buildApiUrl,
  buildAuthHeaders,
  requestJson,
  setUnauthorizedHandler,
} from './http.ts';

test('buildApiUrl normaliza barras finais na base e barra inicial no caminho', () => {
  assert.equal(buildApiUrl('http://localhost:8000/', '/auth/me'), 'http://localhost:8000/auth/me');
  assert.equal(buildApiUrl('http://localhost:8000///', 'conversas'), 'http://localhost:8000/conversas');
  assert.equal(buildApiUrl('  https://api.example.com/ ', '/conversas/123'), 'https://api.example.com/conversas/123');
});

test('buildAuthHeaders inclui Content-Type, ngrok-skip-browser-warning e Authorization apenas quando há token', () => {
  assert.deepEqual(buildAuthHeaders(), {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  });
  assert.deepEqual(buildAuthHeaders(null), {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  });
  assert.deepEqual(buildAuthHeaders('  '), {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  });
  assert.deepEqual(buildAuthHeaders('jwt-token-123'), {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
    Authorization: 'Bearer jwt-token-123',
  });
});

test('requestJson retorna JSON validado em resposta 200 e trata 204 No Content', async () => {
  const fetchMock: typeof fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/ok')) {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(null, { status: 204 });
  };

  const data = await requestJson<{ ok: boolean }>('/ok', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });
  assert.deepEqual(data, { ok: true });

  const empty = await requestJson<void>('/delete', {
    method: 'DELETE',
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });
  assert.equal(empty, undefined);
});

test('requestJson aciona handler global em 401 a menos que skipUnauthorizedHandler seja true', async () => {
  let unauthorizedCalls = 0;
  const unsubscribe = setUnauthorizedHandler(() => {
    unauthorizedCalls += 1;
  });

  const fetch401: typeof fetch = async () =>
    new Response(JSON.stringify({ detail: 'Token expirado' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });

  try {
    await assert.rejects(
      requestJson('/conversas', {
        baseUrl: 'http://localhost:8000',
        token: 'expired-token',
        fetchImpl: fetch401,
      }),
      (err: unknown) => err instanceof ApiError && err.status === 401,
    );
    assert.equal(unauthorizedCalls, 1);

    await assert.rejects(
      requestJson('/auth/login', {
        method: 'POST',
        baseUrl: 'http://localhost:8000',
        skipUnauthorizedHandler: true,
        fetchImpl: fetch401,
      }),
      (err: unknown) => err instanceof ApiError && err.status === 401,
    );
    assert.equal(unauthorizedCalls, 1);
  } finally {
    unsubscribe();
  }
});

test('requestJson lida com JSON inválido em respostas de erro sem expor detalhes internos', async () => {
  const fetch500: typeof fetch = async () =>
    new Response('<html>Internal traceback</html>', { status: 500 });

  await assert.rejects(
    requestJson('/conversas', {
      baseUrl: 'http://localhost:8000',
      fetchImpl: fetch500,
    }),
    (err: unknown) =>
      err instanceof ApiError &&
      err.status === 500 &&
      !err.message.includes('traceback'),
  );
});
