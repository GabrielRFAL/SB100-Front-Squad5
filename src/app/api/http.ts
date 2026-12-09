import { getBackendBaseUrl } from '../backend.ts';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

export function notifyUnauthorized(): void {
  unauthorizedHandler?.();
}

export function buildApiUrl(baseUrl: string, path: string): string {
  const normalizedBase = baseUrl.trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

export function buildAuthHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  };

  if (typeof token === 'string' && token.trim().length > 0) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  return headers;
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 400:
    case 422:
      return 'Dados inválidos. Verifique as informações preenchidas.';
    case 401:
      return 'Sessão expirada ou credenciais inválidas.';
    case 403:
      return 'Você não tem permissão para realizar esta ação.';
    case 404:
      return 'Recurso não encontrado.';
    case 409:
      return 'Conflito com um registro já existente.';
    default:
      return status >= 500
        ? 'Erro interno no servidor. Tente novamente em instantes.'
        : 'Não foi possível concluir a requisição.';
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  if (response.status >= 500) {
    return defaultMessageForStatus(response.status);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return defaultMessageForStatus(response.status);
  }

  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      if (typeof record.detail === 'string' && record.detail.trim()) {
        return record.detail.trim();
      }
      if (typeof record.message === 'string' && record.message.trim()) {
        return record.message.trim();
      }
    }
  } catch {
    // Ignora corpo JSON malformado e usa mensagem padrão segura.
  }

  return defaultMessageForStatus(response.status);
}

export interface RequestJsonOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  baseUrl?: string;
  signal?: AbortSignal;
  skipUnauthorizedHandler?: boolean;
  fetchImpl?: typeof fetch;
}

export async function requestJson<T>(
  path: string,
  options: RequestJsonOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    token,
    baseUrl,
    signal,
    skipUnauthorizedHandler = false,
    fetchImpl = fetch,
  } = options;

  const resolvedBaseUrl = baseUrl ?? (await getBackendBaseUrl());
  const url = buildApiUrl(resolvedBaseUrl, path);

  const response = await fetchImpl(url, {
    method,
    headers: buildAuthHeaders(token),
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (response.status === 401 && !skipUnauthorizedHandler) {
    notifyUnauthorized();
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text.trim()) {
    return undefined as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(response.status, 'Resposta inválida do servidor.');
  }
}
