import { ApiError, requestJson } from '../api/http.ts';
import type {
  ChatChunk,
  ChatMessageItem,
  ConversaDetalhe,
  ConversaResumo,
  CreateConversaPayload,
  Latencias,
  MensagemApi,
  ParsedStreamMetadata,
} from './types.ts';

interface ApiRequestConfig {
  baseUrl?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

function asFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function parseLatencias(value: unknown): Latencias | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const latencias: Latencias = {};

  const keys: Array<keyof Latencias> = [
    'vetorizacao_s',
    'recuperacao_s',
    'ttft_s',
    'geracao_s',
    'judge_s',
    'metricas_s',
    'total_s',
  ];

  let hasAny = false;
  for (const key of keys) {
    const num = asFiniteNumber(record[key]);
    if (num !== undefined) {
      latencias[key] = num;
      hasAny = true;
    }
  }

  return hasAny ? latencias : null;
}

function parseConversaResumo(value: unknown): ConversaResumo {
  if (!value || typeof value !== 'object') {
    throw new ApiError(500, 'Resposta inválida de conversa.');
  }

  const record = value as Record<string, unknown>;
  if (typeof record.id !== 'string' || !record.id.trim()) {
    throw new ApiError(500, 'Identificador de conversa ausente na resposta.');
  }

  return {
    id: record.id,
    titulo: typeof record.titulo === 'string' && record.titulo.trim() ? record.titulo : 'Nova conversa',
    profile: typeof record.profile === 'string' ? record.profile : 'visitante',
    criada_em: typeof record.criada_em === 'string' ? record.criada_em : '',
    atualizada_em: typeof record.atualizada_em === 'string' ? record.atualizada_em : '',
  };
}

function parseMensagemApi(value: unknown, index: number): MensagemApi {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const role = record.role === 'user' ? 'user' : 'assistant';
  const referencias = Array.isArray(record.referencias)
    ? record.referencias.map((item) => String(item)).filter((item) => item.trim().length > 0)
    : null;
  const confidenceScore = asFiniteNumber(record.confidence_score) ?? null;
  const hallucinationFlag = asFiniteNumber(record.hallucination_flag) ?? null;

  return {
    id: asFiniteNumber(record.id) ?? index + 1,
    role,
    content: typeof record.content === 'string' ? record.content : '',
    referencias: referencias && referencias.length > 0 ? referencias : null,
    confidence_score: confidenceScore,
    hallucination_flag: hallucinationFlag,
    latencias: parseLatencias(record.latencias),
    criada_em: typeof record.criada_em === 'string' ? record.criada_em : '',
  };
}

export function mapApiMessagesToChatMessages(mensagens: MensagemApi[]): ChatMessageItem[] {
  return mensagens.map((msg) => ({
    id: `msg-${msg.id}`,
    text: msg.content,
    isUser: msg.role === 'user',
    referencias_principais:
      msg.referencias && msg.referencias.length > 0 ? msg.referencias : undefined,
    confidence_score: msg.confidence_score ?? undefined,
    hallucination_flag: msg.hallucination_flag ?? undefined,
    latencias: msg.latencias ?? undefined,
  }));
}

export function parseStreamMetadata(data: Record<string, unknown>): ParsedStreamMetadata {
  const chunks: ChatChunk[] = Array.isArray(data.chunks)
    ? data.chunks.map((rawChunk, idx) => {
        const chunk =
          rawChunk && typeof rawChunk === 'object'
            ? (rawChunk as Record<string, unknown>)
            : {};
        return {
          id: String(chunk.id ?? `${Date.now()}-${idx}`),
          score: asFiniteNumber(chunk.score) ?? 0,
          file: String(chunk.file ?? 'Desconhecido'),
          chunk_index: asFiniteNumber(chunk.chunk_index) ?? 0,
          preview: String(chunk.preview ?? ''),
        };
      })
    : [];

  const referencias: string[] = Array.isArray(data.referencias_principais)
    ? data.referencias_principais
        .map((ref) => String(ref))
        .filter((ref) => ref.trim().length > 0)
    : [];

  const conversaId =
    typeof data.conversa_id === 'string' && data.conversa_id.trim().length > 0
      ? data.conversa_id.trim()
      : undefined;

  const hallucinationFlag = asFiniteNumber(data.hallucination_flag);
  const confidenceScore = asFiniteNumber(data.confidence_score);
  const latencias = parseLatencias(data.latencias) ?? undefined;

  return {
    conversa_id: conversaId,
    chunks: chunks.length > 0 ? chunks : undefined,
    referencias_principais: referencias.length > 0 ? referencias : undefined,
    hallucination_flag: hallucinationFlag,
    confidence_score: confidenceScore,
    latencias,
  };
}

export async function listConversas(
  token: string,
  config: ApiRequestConfig = {},
): Promise<ConversaResumo[]> {
  const data = await requestJson<unknown>('/conversas', {
    method: 'GET',
    token,
    ...config,
  });

  if (!data || typeof data !== 'object') {
    return [];
  }

  const record = data as Record<string, unknown>;
  if (!Array.isArray(record.conversas)) {
    return [];
  }

  return record.conversas.map(parseConversaResumo);
}

export async function createConversa(
  token: string,
  payload: CreateConversaPayload = {},
  config: ApiRequestConfig = {},
): Promise<ConversaResumo> {
  const data = await requestJson<unknown>('/conversas', {
    method: 'POST',
    token,
    body: payload,
    ...config,
  });

  return parseConversaResumo(data);
}

export async function getConversa(
  token: string,
  conversaId: string,
  config: ApiRequestConfig = {},
): Promise<ConversaDetalhe> {
  const data = await requestJson<unknown>(`/conversas/${encodeURIComponent(conversaId)}`, {
    method: 'GET',
    token,
    ...config,
  });

  const resumo = parseConversaResumo(data);
  const record = data as Record<string, unknown>;
  const mensagens = Array.isArray(record.mensagens)
    ? record.mensagens.map((item, idx) => parseMensagemApi(item, idx))
    : [];

  return {
    ...resumo,
    mensagens,
  };
}

export async function renameConversa(
  token: string,
  conversaId: string,
  titulo: string,
  config: ApiRequestConfig = {},
): Promise<ConversaResumo> {
  const data = await requestJson<unknown>(`/conversas/${encodeURIComponent(conversaId)}`, {
    method: 'PATCH',
    token,
    body: { titulo: titulo.trim() },
    ...config,
  });

  return parseConversaResumo(data);
}

export async function deleteConversa(
  token: string,
  conversaId: string,
  config: ApiRequestConfig = {},
): Promise<void> {
  await requestJson<void>(`/conversas/${encodeURIComponent(conversaId)}`, {
    method: 'DELETE',
    token,
    ...config,
  });
}
