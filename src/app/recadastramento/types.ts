import type { UserProfile } from '../user-profile/types.ts';

/** Status da avaliação de perfil (contrato em Mlflow-Squad4/RECADASTRAMENTO.md). */
export const STATUS_AVALIACAO = [
  'SUGERIDO',
  'SEM_ALTERACAO',
  'DADOS_INSUFICIENTES',
  'INDEFINIDO',
  'EM_CARENCIA',
] as const;
export type StatusAvaliacao = (typeof STATUS_AVALIACAO)[number];

export const STATUS_DECISAO = ['ACEITA', 'RECUSADA', 'AGUARDANDO_REVISAO'] as const;
export type StatusDecisao = (typeof STATUS_DECISAO)[number];

export type DecisaoSugestao = 'ACEITAR' | 'RECUSAR';

/** O recadastramento nunca leva para `visitante`. */
export type PerfilDestino = Exclude<UserProfile, 'visitante'>;

export interface SugestaoPerfil {
  id: string;
  perfil_atual: UserProfile;
  perfil_sugerido: PerfilDestino;
  termos_identificados: string[];
  perguntas_analisadas: number;
  criada_em: string;
}

export interface AvaliacaoPerfil {
  status: StatusAvaliacao;
  sugestao: SugestaoPerfil | null;
}

export interface ResultadoDecisao {
  id: string;
  status: StatusDecisao;
  perfil_vigente: UserProfile;
}

/** Logado: o backend lê o histórico salvo. Anônimo: o front envia a sessão. */
export type PedidoAvaliacao =
  | { tipo: 'logado'; conversaId: string | null }
  | {
      tipo: 'anonimo';
      perfilAtual: UserProfile;
      perguntas: readonly string[];
      recusas: readonly string[];
    };

/** Limites do contrato: o backend responde 422 acima deles. */
export const MAX_PERGUNTAS_ENVIADAS = 20;
export const MAX_CARACTERES_PERGUNTA = 2000;
