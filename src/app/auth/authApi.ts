import { ApiError, requestJson } from '../api/http.ts';
import type { AuthResponse, AuthUsuario, LoginPayload, RegisterPayload } from './types.ts';

interface ApiRequestConfig {
  baseUrl?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

function parseUsuario(value: unknown): AuthUsuario {
  if (!value || typeof value !== 'object') {
    throw new ApiError(500, 'Resposta inválida de usuário.');
  }

  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== 'string' ||
    typeof record.nome !== 'string' ||
    typeof record.email !== 'string'
  ) {
    throw new ApiError(500, 'Dados de usuário incompletos na resposta.');
  }

  return {
    id: record.id,
    nome: record.nome,
    email: record.email,
    criado_em: typeof record.criado_em === 'string' ? record.criado_em : '',
  };
}

function parseAuthResponse(value: unknown): AuthResponse {
  if (!value || typeof value !== 'object') {
    throw new ApiError(500, 'Resposta inválida de autenticação.');
  }

  const record = value as Record<string, unknown>;
  if (typeof record.access_token !== 'string' || !record.access_token.trim()) {
    throw new ApiError(500, 'Token de acesso ausente na resposta.');
  }

  return {
    access_token: record.access_token,
    token_type: typeof record.token_type === 'string' ? record.token_type : 'bearer',
    usuario: parseUsuario(record.usuario),
  };
}

export async function registerUser(
  payload: RegisterPayload,
  config: ApiRequestConfig = {},
): Promise<AuthResponse> {
  const data = await requestJson<unknown>('/auth/register', {
    method: 'POST',
    body: {
      nome: payload.nome.trim(),
      email: payload.email.trim().toLowerCase(),
      senha: payload.senha,
    },
    skipUnauthorizedHandler: true,
    ...config,
  });

  return parseAuthResponse(data);
}

export async function loginUser(
  payload: LoginPayload,
  config: ApiRequestConfig = {},
): Promise<AuthResponse> {
  const data = await requestJson<unknown>('/auth/login', {
    method: 'POST',
    body: {
      email: payload.email.trim().toLowerCase(),
      senha: payload.senha,
    },
    skipUnauthorizedHandler: true,
    ...config,
  });

  return parseAuthResponse(data);
}

export async function getMe(
  token: string,
  config: ApiRequestConfig = {},
): Promise<AuthUsuario> {
  const data = await requestJson<unknown>('/auth/me', {
    method: 'GET',
    token,
    ...config,
  });

  return parseUsuario(data);
}
