import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '../api/http';
import { USER_PROFILE_LABELS, type UserProfile } from '../user-profile/types';
import {
  decidirSugestaoPerfil,
  podeAplicarPerfilSugerido,
  solicitarSugestaoPerfil,
} from './recadastramentoApi';
import type { DecisaoSugestao, SugestaoPerfil } from './types';

/**
 * Abaixo disso o backend responde DADOS_INSUFICIENTES (RECADASTRO_MIN_PERGUNTAS);
 * a sessão anônima nem faz a chamada. Logados sempre consultam: o histórico é do backend.
 */
export const MIN_PERGUNTAS_SESSAO_ANONIMA = 3;

const ERRO_DECISAO = 'Não foi possível registrar sua decisão. Tente novamente.';

interface UseSugestaoPerfilOptions {
  token: string | null;
  isAuthenticated: boolean;
  perfilAtual: UserProfile | null;
  aplicarPerfil: (perfil: UserProfile) => boolean;
}

export interface AvaliarSugestaoArgs {
  conversaId: string | null;
  perguntasSessao: readonly string[];
}

export function useSugestaoPerfil({
  token,
  isAuthenticated,
  perfilAtual,
  aplicarPerfil,
}: UseSugestaoPerfilOptions) {
  const [sugestao, setSugestao] = useState<SugestaoPerfil | null>(null);
  const [isDecidindo, setIsDecidindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const sugestaoAbertaRef = useRef(false);
  const recusasAnonimasRef = useRef<string[]>([]);
  const avaliacaoRef = useRef<AbortController | null>(null);

  const logado = isAuthenticated && Boolean(token);

  useEffect(() => () => avaliacaoRef.current?.abort(), []);

  // Recusas anônimas só valem para a sessão anônima em que foram feitas.
  useEffect(() => {
    recusasAnonimasRef.current = [];
  }, [logado]);

  const fecharModal = useCallback(() => {
    sugestaoAbertaRef.current = false;
    setSugestao(null);
    setErro(null);
  }, []);

  const avaliar = useCallback(
    async ({ conversaId, perguntasSessao }: AvaliarSugestaoArgs) => {
      if (!perfilAtual || sugestaoAbertaRef.current) return;
      if (!logado && perguntasSessao.length < MIN_PERGUNTAS_SESSAO_ANONIMA) return;

      avaliacaoRef.current?.abort();
      const controller = new AbortController();
      avaliacaoRef.current = controller;
      try {
        const avaliacao = await solicitarSugestaoPerfil(
          logado
            ? { tipo: 'logado', conversaId }
            : {
                tipo: 'anonimo',
                perfilAtual,
                perguntas: perguntasSessao,
                recusas: recusasAnonimasRef.current,
              },
          logado ? token : null,
          { signal: controller.signal },
        );
        const nova = avaliacao.sugestao;
        if (controller.signal.aborted || !nova) return;
        if (!podeAplicarPerfilSugerido(nova.perfil_atual, nova.perfil_sugerido)) return;
        sugestaoAbertaRef.current = true;
        setErro(null);
        setAviso(null);
        setSugestao(nova);
      } catch (error) {
        // A sugestão é opcional: uma falha aqui não pode interromper o chat.
        // 401 já é tratado pelo handler global; o resto fica só no console, sem dados.
        if (!controller.signal.aborted && !(error instanceof ApiError)) {
          console.warn('Falha ao avaliar a sugestão de perfil.');
        }
      }
    },
    [logado, perfilAtual, token],
  );

  const decidir = useCallback(
    async (decisao: DecisaoSugestao) => {
      if (!sugestao || isDecidindo) return;
      setIsDecidindo(true);
      setErro(null);
      try {
        const resultado = await decidirSugestaoPerfil(sugestao.id, decisao, logado ? token : null);
        if (resultado.status === 'ACEITA' && aplicarPerfil(resultado.perfil_vigente)) {
          setAviso(`Seu perfil agora é ${USER_PROFILE_LABELS[resultado.perfil_vigente]}.`);
        } else if (resultado.status === 'AGUARDANDO_REVISAO') {
          setAviso('Sua mudança de perfil foi enviada para revisão.');
        } else if (resultado.status === 'RECUSADA' && !logado) {
          recusasAnonimasRef.current = [...recusasAnonimasRef.current, sugestao.id];
        }
        fecharModal();
      } catch (error) {
        setErro(error instanceof ApiError ? error.message : ERRO_DECISAO);
      } finally {
        setIsDecidindo(false);
      }
    },
    [aplicarPerfil, fecharModal, isDecidindo, logado, sugestao, token],
  );

  /** Fechar (Esc ou X) equivale a manter o perfil; depois de um erro, só fecha. */
  const fechar = useCallback(() => {
    if (isDecidindo) return;
    if (erro) {
      fecharModal();
      return;
    }
    void decidir('RECUSAR');
  }, [decidir, erro, fecharModal, isDecidindo]);

  return {
    sugestao,
    isDecidindo,
    erro,
    aviso,
    avaliar,
    aceitar: () => decidir('ACEITAR'),
    recusar: () => decidir('RECUSAR'),
    fechar,
    dispensarAviso: () => setAviso(null),
  };
}
