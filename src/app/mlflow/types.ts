export type AvaliacaoStatus =
  | 'correta'
  | 'interpretacao_diferente'
  | 'incompleta'
  | 'errada'
  | 'sem_contexto';

export type ComparativoAgrupamento = 'experimento' | 'modelo';

export interface EscalaPontuacao {
  errada: number;
  sem_contexto: number;
  incompleta: number;
  interpretacao_diferente: number;
  correta: number;
}

export interface ResumoAvaliacao {
  total_runs: number;
  avaliadas: number;
  erradas: number;
  sem_contexto?: number;
  interpretacoes_diferentes?: number;
  incompletas: number;
  corretas: number;
  pontos_atingidos: number;
  pontos_possiveis: number;
  pontos_possiveis_total?: number;
  porcentagem: number;
  porcentagem_sobre_total?: number;
}

export interface MlflowExperimento {
  experiment_id: string;
  name: string;
  lifecycle_stage: string;
  criado_em: string;
  atualizado_em: string;
  modelos_avaliados: string[];
  resumo_avaliacao: ResumoAvaliacao;
}

export interface MlflowExperimentosResponse {
  escala: EscalaPontuacao;
  pontos_max_por_item: number;
  experimentos: MlflowExperimento[];
}

export interface MlflowRunAvaliacao {
  run_id: string;
  status: AvaliacaoStatus;
  pontos: number;
  observacao: string | null;
  avaliado_por: string | null;
  atualizado_em: string;
}

export interface MlflowRunMetrics {
  confidence_score?: number;
  hallucination_flag?: number;
  judge_fidelidade?: number;
  latencia_total_s?: number;
  [key: string]: number | undefined;
}

export interface MlflowRun {
  ordem: number;
  run_id: string;
  run_name: string;
  status_mlflow: string;
  inicio: string;
  modelo: string;
  pergunta: string;
  resposta: string;
  ground_truth: string | null;
  params: Record<string, unknown>;
  metrics: MlflowRunMetrics;
  avaliacao: MlflowRunAvaliacao | null;
}

export interface MlflowRunsResponse {
  experiment_id: string;
  experiment_name: string;
  modelos: string[];
  escala: EscalaPontuacao;
  resumo: ResumoAvaliacao;
  runs: MlflowRun[];
}

export interface AvaliarAutoPayload {
  sobrescrever?: boolean;
  run_ids?: string[] | null;
}

export interface AvaliarAutoResponse {
  experiment_id: string;
  experiment_name: string;
  modelo_avaliador: string;
  avaliadas_agora: number;
  puladas: number;
  erros: Array<string | Record<string, unknown>>;
  resumo_experimento: ResumoAvaliacao;
}

export interface SalvarAvaliacaoPayload {
  experiment_id: string;
  experiment_name: string;
  modelo: string;
  status: AvaliacaoStatus;
  observacao?: string;
}

export interface SalvarAvaliacaoResponse {
  avaliacao: MlflowRunAvaliacao;
  resumo_experimento: ResumoAvaliacao;
}

export interface ComparativoQueryParams {
  agrupar_por?: ComparativoAgrupamento;
  experiment_ids?: string[];
  baseline_id?: string | null;
}

export interface ComparativoItem {
  id: string;
  label: string;
  modelos: string[];
  experimentos: string[];
  total_runs: number;
  avaliadas: number;
  erradas: number;
  sem_contexto?: number;
  interpretacoes_diferentes?: number;
  incompletas: number;
  corretas: number;
  pontos_atingidos: number;
  pontos_possiveis: number;
  porcentagem: number;
}

export interface ComparativoResumo {
  maior_pontuacao: number;
  maior_porcentagem: number;
  melhor_item: string | null;
  baseline_item: string | null;
  ganho_sobre_baseline: number;
  pontos_percentuais: number;
}

export interface ComparativoResponse {
  agrupar_por: ComparativoAgrupamento;
  escala: EscalaPontuacao;
  pontos_max_por_item: number;
  itens: ComparativoItem[];
  resumo: ComparativoResumo;
}
