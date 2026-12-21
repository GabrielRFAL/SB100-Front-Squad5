import { ApiError, requestJson } from '../api/http.ts';
import {
  ESCOPOS_FAQ,
  MAX_PERGUNTAS_FAQ,
  type CodigoErroLista,
  type EscopoFaq,
  type ListaPerguntasFrequentes,
  type LoteEventosFaq,
  type MonitoramentoFaq,
  type PerguntaFrequente,
  type ResultadoIngestaoFaq,
} from './types.ts';

interface ApiRequestConfig {
  baseUrl?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

const RESPOSTA_INVALIDA = 'Resposta inválida das perguntas frequentes.';
const RESPOSTA_INVALIDA_SERVIDOR = 'Resposta inválida do servidor.';
const HASH_RE = /^[0-9a-f]{64}$/;

function isEscopo(value: unknown): value is EscopoFaq {
  return ESCOPOS_FAQ.some((escopo) => escopo === value);
}

function parsePergunta(value: unknown): PerguntaFrequente | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== 'string' ||
    !HASH_RE.test(record.id) ||
    typeof record.texto !== 'string' ||
    !record.texto.trim() ||
    typeof record.total !== 'number'
  ) {
    return null;
  }
  return { id: record.id, texto: record.texto.trim(), total: record.total };
}

/** Sem a flag do backend, o monitoramento fica desligado (opção mais restritiva). */
function parseMonitoramento(value: unknown): MonitoramentoFaq {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    habilitado: record.habilitado === true,
    versao_schema: typeof record.versao_schema === 'number' ? record.versao_schema : 0,
    guardar_texto: record.guardar_texto === true,
  };
}

export function parseListaPerguntasFrequentes(value: unknown): ListaPerguntasFrequentes {
  if (!value || typeof value !== 'object') throw new ApiError(500, RESPOSTA_INVALIDA);
  const record = value as Record<string, unknown>;
  if (!isEscopo(record.escopo) || !Array.isArray(record.perguntas)) {
    throw new ApiError(500, RESPOSTA_INVALIDA);
  }
  return {
    escopo: record.escopo,
    sessao_faq_id: typeof record.sessao_faq_id === 'string' ? record.sessao_faq_id : '',
    perguntas: record.perguntas
      .map(parsePergunta)
      .filter((pergunta): pergunta is PerguntaFrequente => pergunta !== null)
      .slice(0, MAX_PERGUNTAS_FAQ),
    monitoramento: parseMonitoramento(record.monitoramento),
  };
}

function parseResultadoIngestao(value: unknown): ResultadoIngestaoFaq {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const numero = (campo: unknown) => (typeof campo === 'number' ? campo : 0);
  return {
    aceitos: numero(record.aceitos),
    rejeitados: numero(record.rejeitados),
    duplicados: numero(record.duplicados),
    habilitado: record.habilitado !== false,
  };
}

/** GET /faq/perguntas — perguntas mais frequentes do próprio histórico. */
export async function buscarPerguntasFrequentes(
  token: string | null,
  sessaoFaqId: string,
  config: ApiRequestConfig = {},
): Promise<ListaPerguntasFrequentes> {
  const data = await requestJson<unknown>(
    `/faq/perguntas?sessao_faq_id=${encodeURIComponent(sessaoFaqId)}`,
    { method: 'GET', token, ...config },
  );
  return parseListaPerguntasFrequentes(data);
}

/** POST /faq/eventos — lote de eventos do catálogo (versao_schema 1). */
export async function enviarEventosFaq(
  lote: LoteEventosFaq,
  token: string | null,
  config: ApiRequestConfig = {},
): Promise<ResultadoIngestaoFaq> {
  const data = await requestJson<unknown>('/faq/eventos', {
    method: 'POST',
    body: lote,
    token,
    // Falha do monitoramento não pode deslogar o usuário nem interromper o chat.
    skipUnauthorizedHandler: true,
    ...config,
  });
  return parseResultadoIngestao(data);
}

/** Código do evento `faq_lista_falhou`: só a categoria, nunca a mensagem. */
export function codigoErroLista(error: unknown): CodigoErroLista {
  if (error instanceof ApiError) {
    if (error.message === RESPOSTA_INVALIDA || error.message === RESPOSTA_INVALIDA_SERVIDOR) {
      return 'resposta_invalida';
    }
    return error.status >= 500 ? 'http_5xx' : 'http_4xx';
  }
  if (error instanceof DOMException && error.name === 'TimeoutError') return 'timeout';
  return 'rede';
}
