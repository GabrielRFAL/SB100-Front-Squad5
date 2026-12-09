import type { UserProfile } from '../user-profile/types.ts';

export interface Latencias {
  vetorizacao_s?: number;
  recuperacao_s?: number;
  ttft_s?: number;
  geracao_s?: number;
  judge_s?: number;
  metricas_s?: number;
  total_s?: number;
}

export interface ChatChunk {
  id: string;
  score: number;
  file: string;
  chunk_index: number;
  preview: string;
}

export interface ChatMessageItem {
  id: string;
  text: string;
  isUser: boolean;
  chunks?: ChatChunk[];
  referencias_principais?: string[];
  hallucination_flag?: number;
  confidence_score?: number;
  latencias?: Latencias;
}

export interface ConversaResumo {
  id: string;
  titulo: string;
  profile: string;
  criada_em: string;
  atualizada_em: string;
}

export interface MensagemApi {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  referencias: string[] | null;
  confidence_score: number | null;
  hallucination_flag: number | null;
  latencias: Latencias | null;
  criada_em: string;
}

export interface ConversaDetalhe extends ConversaResumo {
  mensagens: MensagemApi[];
}

export interface CreateConversaPayload {
  titulo?: string;
  profile?: UserProfile;
}

export interface ParsedStreamMetadata {
  conversa_id?: string;
  chunks?: ChatChunk[];
  referencias_principais?: string[];
  hallucination_flag?: number;
  confidence_score?: number;
  latencias?: Latencias;
}
