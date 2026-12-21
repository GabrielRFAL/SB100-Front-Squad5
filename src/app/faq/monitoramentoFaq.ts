import { ApiError } from '../api/http.ts';
import {
  MAX_EVENTOS_POR_LOTE,
  VERSAO_SCHEMA_FAQ,
  type DadosEventoFaq,
  type EventoFaq,
  type LoteEventosFaq,
  type MonitoramentoFaq,
  type ResultadoIngestaoFaq,
} from './types.ts';

export const MAX_TENTATIVAS_ENVIO = 3;
export const ESPERA_BASE_MS = 500;

export interface OpcoesColetorFaq {
  /** POST /faq/eventos; pode lançar `ApiError` ou erro de rede. */
  enviar: (lote: LoteEventosFaq) => Promise<ResultadoIngestaoFaq>;
  gerarId?: () => string;
  agora?: () => Date;
  /** Injetável para os testes não dependerem de esperas reais. */
  sleep?: (ms: number) => Promise<void>;
}

export interface ColetorFaq {
  configurar: (monitoramento: MonitoramentoFaq) => void;
  registrar: (sessaoFaqId: string, dados: DadosEventoFaq) => void;
  enviarPendentes: () => Promise<void>;
}

const esperar = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function deveRepetir(error: unknown): boolean {
  // 4xx não muda com nova tentativa; rede e 5xx (ex.: 503 de persistência) podem mudar.
  return !(error instanceof ApiError) || error.status >= 500;
}

/**
 * Fila de eventos do FAQ com envio em lote, tentativas limitadas e contagem de
 * descartes. Nunca lança: falha de monitoramento não pode afetar o uso do FAQ.
 * - Antes da primeira resposta do backend, os eventos ficam na fila; o backend
 *   decide (responde `habilitado: false` e não grava nada se estiver desligado).
 * - Só monta os campos do catálogo; `texto_pergunta` só se o backend permitir.
 */
export function criarColetorFaq({
  enviar,
  gerarId = () => crypto.randomUUID(),
  agora = () => new Date(),
  sleep = esperar,
}: OpcoesColetorFaq): ColetorFaq {
  let habilitado: boolean | null = null;
  let guardarTexto = false;
  let fila: EventoFaq[] = [];
  let descartados = 0;
  let emAndamento: Promise<void> = Promise.resolve();

  function desligar() {
    habilitado = false;
    fila = [];
  }

  function montar(sessaoFaqId: string, dados: DadosEventoFaq): EventoFaq {
    const comuns = {
      evento_id: gerarId(),
      versao_schema: VERSAO_SCHEMA_FAQ,
      escopo: 'usuario' as const,
      sessao_faq_id: sessaoFaqId,
      ocorrido_em: agora().toISOString(),
    };
    if (dados.evento === 'faq_pergunta_selecionada') {
      const { texto_pergunta: texto, ...semTexto } = dados;
      return guardarTexto && texto
        ? { ...comuns, ...semTexto, texto_pergunta: texto }
        : { ...comuns, ...semTexto };
    }
    return { ...comuns, ...dados };
  }

  async function enviarLote(eventos: EventoFaq[]): Promise<void> {
    const lote: LoteEventosFaq = { eventos, descartados_cliente: descartados };
    for (let tentativa = 1; tentativa <= MAX_TENTATIVAS_ENVIO; tentativa += 1) {
      try {
        const resultado = await enviar(lote);
        descartados = Math.max(0, descartados - lote.descartados_cliente);
        if (!resultado.habilitado) desligar();
        return;
      } catch (error) {
        if (!deveRepetir(error) || tentativa === MAX_TENTATIVAS_ENVIO) break;
        await sleep(ESPERA_BASE_MS * 2 ** (tentativa - 1));
      }
    }
    descartados += eventos.length;
    console.warn('Falha ao enviar eventos de uso do FAQ.');
  }

  async function esvaziar(): Promise<void> {
    while (habilitado !== false && fila.length > 0) {
      const eventos = fila.slice(0, MAX_EVENTOS_POR_LOTE);
      fila = fila.slice(MAX_EVENTOS_POR_LOTE);
      await enviarLote(eventos);
    }
  }

  return {
    configurar(monitoramento) {
      guardarTexto = monitoramento.guardar_texto;
      if (monitoramento.habilitado) {
        habilitado = true;
      } else {
        desligar();
      }
    },
    registrar(sessaoFaqId, dados) {
      if (habilitado === false) return;
      fila.push(montar(sessaoFaqId, dados));
    },
    enviarPendentes() {
      emAndamento = emAndamento.then(esvaziar, esvaziar);
      return emAndamento;
    },
  };
}
