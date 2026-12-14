import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';

import { Badge } from '../components/ui/badge';
import { formatPercentPtBr } from './formatters';
import type {
  AvaliacaoStatus,
  AvaliarAutoResponse,
  EscalaPontuacao,
  MlflowRun,
  MlflowRunsResponse,
} from './types';

type RunFilter =
  | 'todas'
  | 'pendentes'
  | 'correta'
  | 'interpretacao_diferente'
  | 'incompleta'
  | 'sem_contexto'
  | 'errada';

interface MlflowRunEvaluatorProps {
  runsData: MlflowRunsResponse | null;
  isLoading: boolean;
  error: string | null;
  isAutoEvaluating: boolean;
  autoResult: AvaliarAutoResponse | null;
  savingRunId: string | null;
  isExportingCsv: boolean;
  onExportCsv: () => void;
  onAvaliarAuto: (sobrescrever: boolean, runIds?: string[]) => Promise<void>;
  onSaveRunEvaluation: (
    run: MlflowRun,
    status: AvaliacaoStatus,
    observacao: string,
  ) => Promise<void>;
  onRemoveRunEvaluation: (run: MlflowRun) => Promise<void>;
}

const STATUS_BADGE_CLASSES: Record<AvaliacaoStatus, string> = {
  correta: 'border-emerald-200 bg-emerald-100 text-emerald-900',
  interpretacao_diferente: 'border-sky-200 bg-sky-100 text-sky-900',
  incompleta: 'border-amber-200 bg-amber-100 text-amber-900',
  sem_contexto: 'border-indigo-200 bg-indigo-50 text-indigo-900',
  errada: 'border-rose-200 bg-rose-100 text-rose-900',
};

function getStatusLabel(status: AvaliacaoStatus, escala: EscalaPontuacao): string {
  const labels: Record<AvaliacaoStatus, string> = {
    correta: 'Correta',
    interpretacao_diferente: 'Interpretação diferente',
    incompleta: 'Incompleta',
    sem_contexto: 'Sem contexto',
    errada: 'Errada',
  };
  return `${labels[status]} (${escala[status]} pts)`;
}

export function MlflowRunEvaluator({
  runsData,
  isLoading,
  error,
  isAutoEvaluating,
  autoResult,
  savingRunId,
  isExportingCsv,
  onExportCsv,
  onAvaliarAuto,
  onSaveRunEvaluation,
  onRemoveRunEvaluation,
}: MlflowRunEvaluatorProps) {
  const [filter, setFilter] = useState<RunFilter>('todas');
  const [sobrescreverAuto, setSobrescreverAuto] = useState(false);
  const [observacaoDrafts, setObservacaoDrafts] = useState<Record<string, string>>({});
  const [collapsedRuns, setCollapsedRuns] = useState<Record<string, boolean>>({});

  if (isLoading && !runsData) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-700" aria-hidden="true" />
          <span>Carregando runs do experimento...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900"
      >
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
        <span>{error}</span>
      </div>
    );
  }

  if (!runsData) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-base font-semibold text-slate-800">
          Selecione um experimento à esquerda
        </p>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          Visualize as runs, escolha uma das cinco classificações ou rode a avaliação automática com GPT-OSS-120B.
        </p>
      </div>
    );
  }

  const { resumo, runs } = runsData;
  const pendentesCount = runs.filter((r) => r.avaliacao === null).length;

  const filteredRuns = runs.filter((run) => {
    if (filter === 'todas') return true;
    if (filter === 'pendentes') return run.avaliacao === null;
    return run.avaliacao?.status === filter;
  });

  const semContextoCount = resumo.sem_contexto ?? 0;
  const interpretacoesDiferentesCount = resumo.interpretacoes_diferentes ?? 0;
  const escala = runsData.escala;

  const filterOptions: Array<{ id: RunFilter; label: string; count: number }> = [
    { id: 'todas', label: 'Todas', count: runs.length },
    { id: 'pendentes', label: 'Pendentes', count: pendentesCount },
    { id: 'correta', label: 'Corretas', count: resumo.corretas },
    { id: 'interpretacao_diferente', label: 'Interpretações diferentes', count: interpretacoesDiferentesCount },
    { id: 'incompleta', label: 'Incompletas', count: resumo.incompletas },
    { id: 'sem_contexto', label: 'Sem contexto', count: semContextoCount },
    { id: 'errada', label: 'Erradas', count: resumo.erradas },
  ];

  const getDraftObservacao = (run: MlflowRun): string => {
    if (run.run_id in observacaoDrafts) {
      return observacaoDrafts[run.run_id];
    }
    return run.avaliacao?.observacao ?? '';
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho com resumo ao vivo do experimento */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-slate-900" title={runsData.experiment_name}>
              {runsData.experiment_name}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>
                Progresso: <strong className="text-slate-800">{resumo.avaliadas}/{resumo.total_runs}</strong> avaliadas
              </span>
              {runsData.modelos.length > 0 && (
                <>
                  <span>·</span>
                  <span>Modelos: {runsData.modelos.join(', ')}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={sobrescreverAuto}
                onChange={(e) => setSobrescreverAuto(e.target.checked)}
                disabled={isAutoEvaluating}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              Reavaliar já avaliadas
            </label>

            <button
              type="button"
              disabled={isAutoEvaluating}
              onClick={() => onAvaliarAuto(sobrescreverAuto)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-emerald-400"
            >
              {isAutoEvaluating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {isAutoEvaluating ? 'Avaliando com IA...' : 'Avaliar com IA (GPT-OSS-120B)'}
            </button>

            <button
              type="button"
              disabled={isExportingCsv}
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50"
            >
              {isExportingCsv ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Exportar CSV
            </button>
          </div>
        </div>

        {/* Métricas do resumo ao vivo */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              Corretas ({escala.correta} pts)
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-900">
              {resumo.corretas}
            </p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-800">
              Interpretações diferentes ({escala.interpretacao_diferente} pts)
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-sky-900">
              {interpretacoesDiferentesCount}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Incompletas ({escala.incompleta} pts)
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-amber-900">
              {resumo.incompletas}
            </p>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-800">
              Sem contexto ({escala.sem_contexto} pts)
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-indigo-900">
              {semContextoCount}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-800">
              Erradas ({escala.errada} pts)
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-rose-900">
              {resumo.erradas}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pontuação total
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
              {resumo.pontos_atingidos} / {resumo.pontos_possiveis}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-neutral-950 p-3 text-white">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Aproveitamento
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-400">
              {formatPercentPtBr(resumo.porcentagem)}
            </p>
          </div>
        </div>

        {/* Feedback da avaliação automática */}
        {autoResult && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              Avaliação automática ({autoResult.modelo_avaliador}):{' '}
              <strong>{autoResult.avaliadas_agora}</strong> avaliadas agora,{' '}
              <strong>{autoResult.puladas}</strong> puladas
              {autoResult.erros.length > 0 && (
                <span className="text-rose-800">
                  {' '}· {autoResult.erros.length} erro(s)
                </span>
              )}
              .
            </span>
          </div>
        )}

        {/* Filtros rápidos */}
        <div
          className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4"
          role="tablist"
          aria-label="Filtrar runs por classificação"
        >
          {filterOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={filter === opt.id}
              onClick={() => setFilter(opt.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                filter === opt.id
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {opt.label}{' '}
              <span className="ml-1 tabular-nums opacity-75">({opt.count})</span>
            </button>
          ))}
        </div>
      </section>

      {/* Lista de runs */}
      {filteredRuns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Nenhuma run corresponde ao filtro selecionado.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRuns.map((run) => {
            const isSaving = savingRunId === run.run_id;
            const currentStatus = run.avaliacao?.status ?? null;
            const isCollapsed = Boolean(collapsedRuns[run.run_id]);
            const draftObs = getDraftObservacao(run);

            return (
              <article
                key={run.run_id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                {/* Cabeçalho da run */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 text-xs font-bold text-slate-700">
                      #{run.ordem}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      {run.modelo || run.run_name}
                    </span>
                    {currentStatus ? (
                      <Badge className={STATUS_BADGE_CLASSES[currentStatus]}>
                        {getStatusLabel(currentStatus, escala)}
                      </Badge>
                    ) : (
                      <Badge className="border-slate-200 bg-slate-100 text-slate-600">
                        Pendente
                      </Badge>
                    )}
                  </div>

                  {/* Métricas rápidas do MLflow */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {run.metrics.confidence_score !== undefined && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700">
                        Confiança: {Math.round(run.metrics.confidence_score * 100)}%
                      </span>
                    )}
                    {run.metrics.hallucination_flag !== undefined && (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-medium ${
                          run.metrics.hallucination_flag === 0
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-rose-200 bg-rose-50 text-rose-800'
                        }`}
                      >
                        {run.metrics.hallucination_flag === 0
                          ? 'Sem alucinação'
                          : 'Possível alucinação'}
                      </span>
                    )}
                    {run.metrics.judge_fidelidade !== undefined && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700">
                        Fidelidade: {(run.metrics.judge_fidelidade * 100).toFixed(0)}%
                      </span>
                    )}
                    {run.metrics.latencia_total_s !== undefined && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-600">
                        {run.metrics.latencia_total_s.toFixed(1)}s
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedRuns((prev) => ({
                          ...prev,
                          [run.run_id]: !prev[run.run_id],
                        }))
                      }
                      aria-label={isCollapsed ? 'Expandir run' : 'Recolher run'}
                      className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronUp className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Pergunta */}
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Pergunta
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 whitespace-pre-wrap">
                    {run.pergunta || '—'}
                  </p>
                </div>

                {!isCollapsed && (
                  <>
                    {/* Resposta gerada vs Gabarito */}
                    <div
                      className={`mt-3 grid gap-3 ${
                        run.ground_truth ? 'md:grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      <div className="rounded-xl border border-slate-200 bg-white p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                          Resposta gerada
                        </p>
                        <div className="mt-2 max-h-72 overflow-y-auto text-sm leading-relaxed text-slate-800">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                              ul: ({ children }) => <ul className="mb-2 list-disc pl-5 space-y-1">{children}</ul>,
                              ol: ({ children }) => <ol className="mb-2 list-decimal pl-5 space-y-1">{children}</ol>,
                              strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
                            }}
                          >
                            {run.resposta || 'Sem resposta registrada.'}
                          </ReactMarkdown>
                        </div>
                      </div>

                      {run.ground_truth && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-900">
                            Gabarito (Ground Truth)
                          </p>
                          <p className="mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                            {run.ground_truth}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Ações de avaliação */}
                    <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => onSaveRunEvaluation(run, 'correta', draftObs)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50 ${
                            currentStatus === 'correta'
                              ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                          }`}
                        >
                          Correta ({escala.correta})
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => onSaveRunEvaluation(run, 'interpretacao_diferente', draftObs)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:opacity-50 ${
                            currentStatus === 'interpretacao_diferente'
                              ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                              : 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100'
                          }`}
                        >
                          Interpretação diferente ({escala.interpretacao_diferente})
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => onSaveRunEvaluation(run, 'incompleta', draftObs)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:opacity-50 ${
                            currentStatus === 'incompleta'
                              ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
                              : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          }`}
                        >
                          Incompleta ({escala.incompleta})
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => onSaveRunEvaluation(run, 'sem_contexto', draftObs)}
                          title="Sem contexto na base (abstenção sem alucinação)"
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 disabled:opacity-50 ${
                            currentStatus === 'sem_contexto'
                              ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                              : 'border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
                          }`}
                        >
                          Sem contexto ({escala.sem_contexto})
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => onSaveRunEvaluation(run, 'errada', draftObs)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:opacity-50 ${
                            currentStatus === 'errada'
                              ? 'border-rose-600 bg-rose-600 text-white shadow-sm'
                              : 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                          }`}
                        >
                          Errada ({escala.errada})
                        </button>

                        {isSaving && (
                          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-label="Salvando" />
                        )}

                        {currentStatus && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => onRemoveRunEvaluation(run)}
                            title="Limpar avaliação"
                            aria-label={`Limpar avaliação da run #${run.ordem}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Limpar
                          </button>
                        )}
                      </div>

                      <div className="flex flex-1 items-center gap-2 lg:max-w-md">
                        <input
                          type="text"
                          value={draftObs}
                          onChange={(e) =>
                            setObservacaoDrafts((prev) => ({
                              ...prev,
                              [run.run_id]: e.target.value,
                            }))
                          }
                          placeholder="Observação curta (opcional)..."
                          aria-label={`Observação da run #${run.ordem}`}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        />
                        {currentStatus && draftObs !== (run.avaliacao?.observacao ?? '') && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => onSaveRunEvaluation(run, currentStatus, draftObs)}
                            className="shrink-0 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            Salvar obs.
                          </button>
                        )}
                      </div>
                    </div>

                    {run.avaliacao?.avaliado_por && (
                      <p className="mt-2 text-[11px] text-slate-400">
                        Avaliado por <span className="font-medium text-slate-500">{run.avaliacao.avaliado_por}</span>
                      </p>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
