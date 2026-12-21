/**
 * Contrato do FAQ por usuário e do seu monitoramento (versao_schema 1).
 * Fonte: Mlflow-Squad4/FAQ_MONITORAMENTO.md e faq/catalogo.py.
 */

export const VERSAO_SCHEMA_FAQ = 1;
export const ESCOPOS_FAQ = ['usuario', 'global'] as const;
export type EscopoFaq = (typeof ESCOPOS_FAQ)[number];

export const MAX_EVENTOS_POR_LOTE = 50;
export const MAX_PERGUNTAS_FAQ = 20;

export const CODIGOS_ERRO_LISTA = [
  'rede',
  'http_4xx',
  'http_5xx',
  'resposta_invalida',
  'timeout',
] as const;
export type CodigoErroLista = (typeof CODIGOS_ERRO_LISTA)[number];

export type MotivoFechamento = 'fechar' | 'selecao';

export interface PerguntaFrequente {
  /** HMAC do texto normalizado, gerado pelo backend (64 caracteres hex). */
  id: string;
  texto: string;
  total: number;
}

export interface MonitoramentoFaq {
  habilitado: boolean;
  versao_schema: number;
  guardar_texto: boolean;
}

export interface ListaPerguntasFrequentes {
  escopo: EscopoFaq;
  sessao_faq_id: string;
  perguntas: PerguntaFrequente[];
  monitoramento: MonitoramentoFaq;
}

interface CamposComuns {
  evento_id: string;
  versao_schema: number;
  escopo: EscopoFaq;
  sessao_faq_id: string;
  ocorrido_em: string;
}

/** Campos específicos de cada evento que o front emite (sem os comuns). */
export type DadosEventoFaq =
  | { evento: 'faq_aberto' }
  | { evento: 'faq_lista_carregada'; quantidade_itens: number; lista_vazia: boolean }
  | { evento: 'faq_lista_falhou'; codigo_erro: CodigoErroLista }
  | {
      evento: 'faq_pergunta_selecionada';
      pergunta_id: string;
      posicao: number;
      texto_pergunta?: string;
    }
  | { evento: 'faq_fechado'; duracao_ms: number; motivo: MotivoFechamento };

export type EventoFaq = CamposComuns & DadosEventoFaq;

export interface LoteEventosFaq {
  eventos: EventoFaq[];
  descartados_cliente: number;
}

export interface ResultadoIngestaoFaq {
  aceitos: number;
  rejeitados: number;
  duplicados: number;
  habilitado: boolean;
}
