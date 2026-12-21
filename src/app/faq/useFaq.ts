import { useCallback, useEffect, useRef, useState } from 'react';

import { buscarPerguntasFrequentes, codigoErroLista, enviarEventosFaq } from './faqApi';
import { criarColetorFaq, type ColetorFaq } from './monitoramentoFaq';
import type { MotivoFechamento, PerguntaFrequente } from './types';

export type EstadoFaq = 'carregando' | 'erro' | 'pronto';

const ERRO_CARREGAR = 'Não foi possível carregar suas perguntas frequentes.';

interface UseFaqOptions {
  token: string | null;
  /** Chamado com o texto da pergunta escolhida (envia ao chat). */
  onSelecionar: (texto: string) => void;
}

export function useFaq({ token, onSelecionar }: UseFaqOptions) {
  const [aberto, setAberto] = useState(false);
  const [estado, setEstado] = useState<EstadoFaq>('carregando');
  const [perguntas, setPerguntas] = useState<PerguntaFrequente[]>([]);
  const tokenRef = useRef(token);
  const sessaoRef = useRef<string | null>(null);
  const abertoEmRef = useRef(0);
  const carregamentoRef = useRef<AbortController | null>(null);
  const coletorRef = useRef<ColetorFaq | null>(null);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const coletor = useCallback((): ColetorFaq => {
    coletorRef.current ??= criarColetorFaq({
      enviar: (lote) => enviarEventosFaq(lote, tokenRef.current),
    });
    return coletorRef.current;
  }, []);

  // Melhor esforço ao sair da página; o que não chegar é limitação documentada.
  useEffect(() => {
    const aoSair = () => void coletorRef.current?.enviarPendentes();
    window.addEventListener('pagehide', aoSair);
    return () => {
      window.removeEventListener('pagehide', aoSair);
      carregamentoRef.current?.abort();
    };
  }, []);

  const carregar = useCallback(async () => {
    const sessao = sessaoRef.current;
    if (!sessao) return;
    carregamentoRef.current?.abort();
    const controller = new AbortController();
    carregamentoRef.current = controller;
    setEstado('carregando');
    try {
      const lista = await buscarPerguntasFrequentes(tokenRef.current, sessao, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      coletor().configurar(lista.monitoramento);
      coletor().registrar(sessao, {
        evento: 'faq_lista_carregada',
        quantidade_itens: lista.perguntas.length,
        lista_vazia: lista.perguntas.length === 0,
      });
      setPerguntas(lista.perguntas);
      setEstado('pronto');
    } catch (error) {
      if (controller.signal.aborted) return;
      coletor().registrar(sessao, {
        evento: 'faq_lista_falhou',
        codigo_erro: codigoErroLista(error),
      });
      setEstado('erro');
    }
  }, [coletor]);

  const abrir = useCallback(() => {
    const sessao = crypto.randomUUID();
    sessaoRef.current = sessao;
    abertoEmRef.current = Date.now();
    coletor().registrar(sessao, { evento: 'faq_aberto' });
    setPerguntas([]);
    setAberto(true);
    void carregar();
  }, [carregar, coletor]);

  const encerrar = useCallback(
    (motivo: MotivoFechamento) => {
      const sessao = sessaoRef.current;
      if (!sessao) return;
      carregamentoRef.current?.abort();
      coletor().registrar(sessao, {
        evento: 'faq_fechado',
        duracao_ms: Math.max(0, Date.now() - abertoEmRef.current),
        motivo,
      });
      sessaoRef.current = null;
      setAberto(false);
      void coletor().enviarPendentes();
    },
    [coletor],
  );

  const selecionar = useCallback(
    (pergunta: PerguntaFrequente, posicao: number) => {
      const sessao = sessaoRef.current;
      if (!sessao) return;
      coletor().registrar(sessao, {
        evento: 'faq_pergunta_selecionada',
        pergunta_id: pergunta.id,
        posicao,
        texto_pergunta: pergunta.texto,
      });
      encerrar('selecao');
      onSelecionar(pergunta.texto);
    },
    [coletor, encerrar, onSelecionar],
  );

  return {
    aberto,
    estado,
    perguntas,
    erro: estado === 'erro' ? ERRO_CARREGAR : null,
    abrir,
    fechar: () => encerrar('fechar'),
    tentarNovamente: () => void carregar(),
    selecionar,
  };
}
