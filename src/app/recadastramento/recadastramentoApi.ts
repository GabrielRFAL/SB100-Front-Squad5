import { ApiError, requestJson } from '../api/http.ts';
import { isUserProfile, type UserProfile } from '../user-profile/types.ts';
import {
  MAX_CARACTERES_PERGUNTA,
  MAX_PERGUNTAS_ENVIADAS,
  STATUS_AVALIACAO,
  STATUS_DECISAO,
  type AvaliacaoPerfil,
  type DecisaoSugestao,
  type PedidoAvaliacao,
  type PerfilDestino,
  type ResultadoDecisao,
  type StatusAvaliacao,
  type StatusDecisao,
  type SugestaoPerfil,
} from './types.ts';

interface ApiRequestConfig {
  baseUrl?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

const RESPOSTA_INVALIDA = 'Resposta inválida da sugestão de perfil.';

/** Regra de transição (doc C3): nunca para visitante, nunca para o mesmo perfil. */
export function podeAplicarPerfilSugerido(atual: UserProfile, sugerido: UserProfile): boolean {
  return sugerido !== 'visitante' && sugerido !== atual;
}

function isPerfilDestino(value: unknown): value is PerfilDestino {
  return isUserProfile(value) && value !== 'visitante';
}

function isStatusAvaliacao(value: unknown): value is StatusAvaliacao {
  return STATUS_AVALIACAO.some((status) => status === value);
}

function isStatusDecisao(value: unknown): value is StatusDecisao {
  return STATUS_DECISAO.some((status) => status === value);
}

function parseSugestao(value: unknown): SugestaoPerfil {
  if (!value || typeof value !== 'object') throw new ApiError(500, RESPOSTA_INVALIDA);
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== 'string' ||
    !record.id ||
    !isUserProfile(record.perfil_atual) ||
    !isPerfilDestino(record.perfil_sugerido) ||
    !podeAplicarPerfilSugerido(record.perfil_atual, record.perfil_sugerido)
  ) {
    throw new ApiError(500, RESPOSTA_INVALIDA);
  }

  return {
    id: record.id,
    perfil_atual: record.perfil_atual,
    perfil_sugerido: record.perfil_sugerido,
    termos_identificados: Array.isArray(record.termos_identificados)
      ? record.termos_identificados.filter((t): t is string => typeof t === 'string').slice(0, 10)
      : [],
    perguntas_analisadas:
      typeof record.perguntas_analisadas === 'number' ? record.perguntas_analisadas : 0,
    criada_em: typeof record.criada_em === 'string' ? record.criada_em : '',
  };
}

export function parseAvaliacaoPerfil(value: unknown): AvaliacaoPerfil {
  if (!value || typeof value !== 'object') throw new ApiError(500, RESPOSTA_INVALIDA);
  const record = value as Record<string, unknown>;
  if (!isStatusAvaliacao(record.status)) throw new ApiError(500, RESPOSTA_INVALIDA);

  if (record.status !== 'SUGERIDO') return { status: record.status, sugestao: null };
  return { status: record.status, sugestao: parseSugestao(record.sugestao) };
}

export function parseResultadoDecisao(value: unknown): ResultadoDecisao {
  if (!value || typeof value !== 'object') throw new ApiError(500, RESPOSTA_INVALIDA);
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== 'string' ||
    !isStatusDecisao(record.status) ||
    !isUserProfile(record.perfil_vigente)
  ) {
    throw new ApiError(500, RESPOSTA_INVALIDA);
  }
  return { id: record.id, status: record.status, perfil_vigente: record.perfil_vigente };
}

function corpoDoPedido(pedido: PedidoAvaliacao): Record<string, unknown> {
  if (pedido.tipo === 'logado') {
    return pedido.conversaId ? { conversa_id: pedido.conversaId } : {};
  }

  const validas = pedido.perguntas
    .map((pergunta) => pergunta.trim())
    .filter((pergunta) => pergunta.length > 0);
  return {
    perfil_atual: pedido.perfilAtual,
    perguntas: validas
      .slice(-MAX_PERGUNTAS_ENVIADAS)
      .map((pergunta) => pergunta.slice(0, MAX_CARACTERES_PERGUNTA)),
    total_perguntas: validas.length,
    recusas: pedido.recusas.slice(-MAX_PERGUNTAS_ENVIADAS),
  };
}

/** POST /recadastramento/perfil/sugestao — avalia o perfil pelas perguntas. */
export async function solicitarSugestaoPerfil(
  pedido: PedidoAvaliacao,
  token: string | null,
  config: ApiRequestConfig = {},
): Promise<AvaliacaoPerfil> {
  const data = await requestJson<unknown>('/recadastramento/perfil/sugestao', {
    method: 'POST',
    body: corpoDoPedido(pedido),
    token: pedido.tipo === 'logado' ? token : null,
    ...config,
  });
  return parseAvaliacaoPerfil(data);
}

/** POST /recadastramento/perfil/sugestoes/{id}/decisao — só o id identifica o perfil. */
export async function decidirSugestaoPerfil(
  id: string,
  decisao: DecisaoSugestao,
  token: string | null,
  config: ApiRequestConfig = {},
): Promise<ResultadoDecisao> {
  const data = await requestJson<unknown>(
    `/recadastramento/perfil/sugestoes/${encodeURIComponent(id)}/decisao`,
    { method: 'POST', body: { decisao }, token, ...config },
  );
  return parseResultadoDecisao(data);
}
