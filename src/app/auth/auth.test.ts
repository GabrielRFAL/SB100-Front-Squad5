import assert from 'node:assert/strict';
import test from 'node:test';

import { ApiError } from '../api/http.ts';
import { getMe, loginUser, registerUser } from './authApi.ts';
import {
  AUTH_TOKEN_STORAGE_KEY,
  clearStoredAuthToken,
  getStoredAuthToken,
  saveStoredAuthToken,
  type StorageLike,
} from './storage.ts';
import { validateLoginForm, validateRegisterForm } from './validation.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('storage persiste, lê e limpa o access_token com segurança', () => {
  const storage = createMemoryStorage();
  assert.equal(getStoredAuthToken(storage), null);

  assert.equal(saveStoredAuthToken('token-abc', storage), true);
  assert.equal(storage.getItem(AUTH_TOKEN_STORAGE_KEY), 'token-abc');
  assert.equal(getStoredAuthToken(storage), 'token-abc');

  clearStoredAuthToken(storage);
  assert.equal(getStoredAuthToken(storage), null);
});

test('storage trata falhas sem lançar exceção', () => {
  const brokenStorage: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };

  assert.equal(getStoredAuthToken(brokenStorage), null);
  assert.equal(saveStoredAuthToken('token', brokenStorage), false);
  assert.doesNotThrow(() => clearStoredAuthToken(brokenStorage));
});

test('validateRegisterForm valida nome (min 2), email e senha (6 a 72)', () => {
  assert.equal(validateRegisterForm({ nome: 'A', email: 'a@b.com', senha: 'password' }).valid, false);
  assert.equal(validateRegisterForm({ nome: 'Ana', email: 'invalido', senha: 'password' }).valid, false);
  assert.equal(validateRegisterForm({ nome: 'Ana', email: 'ana@sb100.org', senha: '12345' }).valid, false);
  assert.equal(validateRegisterForm({ nome: 'Ana', email: 'ana@sb100.org', senha: 'a'.repeat(73) }).valid, false);

  const ok = validateRegisterForm({ nome: 'Ana Silva', email: 'ana@sb100.org', senha: 'segredo123' });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});
});

test('validateLoginForm exige email válido e senha preenchida', () => {
  assert.equal(validateLoginForm({ email: '', senha: '' }).valid, false);
  assert.equal(validateLoginForm({ email: 'ana@sb100.org', senha: '123' }).valid, true);
});

test('registerUser envia POST /auth/register e valida resposta 201', async () => {
  let capturedBody = '';
  const fetchMock: typeof fetch = async (_url, init) => {
    capturedBody = String(init?.body ?? '');
    return new Response(
      JSON.stringify({
        access_token: 'jwt-123',
        token_type: 'bearer',
        usuario: {
          id: 'u-1',
          nome: 'Ana Silva',
          email: 'ana@sb100.org',
          criado_em: '2026-01-01T00:00:00Z',
        },
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const result = await registerUser(
    { nome: ' Ana Silva ', email: 'ANA@sb100.org', senha: 'password123' },
    { baseUrl: 'http://localhost:8000', fetchImpl: fetchMock },
  );

  assert.equal(result.access_token, 'jwt-123');
  assert.equal(result.usuario.nome, 'Ana Silva');
  assert.deepEqual(JSON.parse(capturedBody), {
    nome: 'Ana Silva',
    email: 'ana@sb100.org',
    senha: 'password123',
  });
});

test('loginUser envia POST /auth/login e trata 401 com mensagem amigável', async () => {
  const fetch401: typeof fetch = async () =>
    new Response(JSON.stringify({ detail: 'Credenciais inválidas' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });

  await assert.rejects(
    loginUser(
      { email: 'ana@sb100.org', senha: 'wrong' },
      { baseUrl: 'http://localhost:8000', fetchImpl: fetch401 },
    ),
    (err: unknown) => err instanceof ApiError && err.status === 401,
  );
});

test('getMe envia Authorization Bearer e retorna usuário validado', async () => {
  let authHeader = '';
  const fetchMock: typeof fetch = async (_url, init) => {
    authHeader = (init?.headers as Record<string, string>)?.Authorization ?? '';
    return new Response(
      JSON.stringify({
        id: 'u-1',
        nome: 'Ana Silva',
        email: 'ana@sb100.org',
        criado_em: '2026-01-01T00:00:00Z',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const user = await getMe('jwt-123', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });

  assert.equal(authHeader, 'Bearer jwt-123');
  assert.equal(user.id, 'u-1');
  assert.equal(user.email, 'ana@sb100.org');
});
