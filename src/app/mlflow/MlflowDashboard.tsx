import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BarChart3, FlaskConical } from 'lucide-react';

import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';
import { MlflowComparisonCard } from './MlflowComparisonCard';
import { MlflowExperimentsList } from './MlflowExperimentsList';
import { MlflowRunEvaluator } from './MlflowRunEvaluator';
import {
  avaliarExperimentoAuto,
  exportExperimentCsv,
  getComparativo,
  listExperimentRuns,
  listExperimentos,
  removerAvaliacaoRun,
  salvarAvaliacaoRun,
  triggerBlobDownload,
} from './mlflowService';
import type {
  AvaliacaoStatus,
  AvaliarAutoResponse,
  ComparativoAgrupamento,
  ComparativoResponse,
  EscalaPontuacao,
  MlflowExperimento,
  MlflowRun,
  MlflowRunsResponse,
} from './types';

type DashboardTab = 'avaliacao' | 'comparativo';

export function MlflowDashboard() {
  const { token } = useAuth();

  const [subTab, setSubTab] = useState<DashboardTab>('avaliacao');
  const [experimentos, setExperimentos] = useState<MlflowExperimento[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingExperimentos, setIsLoadingExperimentos] = useState(true);
  const [experimentosError, setExperimentosError] = useState<string | null>(null);

  const [activeExperimentId, setActiveExperimentId] = useState<string | null>(null);
  const [runsData, setRunsData] = useState<MlflowRunsResponse | null>(null);
  const [isLoadingRuns, setIsLoadingRuns] = useState(false);
  const [runsError, setRunsError] = useState<string | null>(null);

  const [isAutoEvaluating, setIsAutoEvaluating] = useState(false);
  const [autoResult, setAutoResult] = useState<AvaliarAutoResponse | null>(null);
  const [savingRunId, setSavingRunId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Estado do Comparativo (Área C)
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
  const [agruparPor, setAgruparPor] = useState<ComparativoAgrupamento>('experimento');
  const [baselineId, setBaselineId] = useState<string>('');
  const [comparativo, setComparativo] = useState<ComparativoResponse | null>(null);
  const [isLoadingComparativo, setIsLoadingComparativo] = useState(false);
  const [comparativoError, setComparativoError] = useState<string | null>(null);
  const [escalaExperimentos, setEscalaExperimentos] = useState<EscalaPontuacao>({
    correta: 10,
    interpretacao_diferente: 7,
    incompleta: 5,
    errada: 3,
    sem_contexto: 3,
  });
  const [pontosMaxPorItem, setPontosMaxPorItem] = useState(10);

  const fetchExperimentos = useCallback(async () => {
    setIsLoadingExperimentos(true);
    setExperimentosError(null);
    try {
      const response = await listExperimentos(token);
      setExperimentos(response.experimentos);
      setEscalaExperimentos(response.escala);
      setPontosMaxPorItem(response.pontos_max_por_item);

      setSelectedCompareIds((prev) => {
        if (prev.length > 0) {
          const validIds = new Set(response.experimentos.map((e) => e.experiment_id));
          return prev.filter((id) => validIds.has(id));
        }
        const avaliados = response.experimentos
          .filter((e) => e.resumo_avaliacao.avaliadas > 0)
          .slice(0, 3)
          .map((e) => e.experiment_id);
        return avaliados.length > 0
          ? avaliados
          : response.experimentos.slice(0, 3).map((e) => e.experiment_id);
      });

      setActiveExperimentId((prev) => {
        if (prev && response.experimentos.some((e) => e.experiment_id === prev)) {
          return prev;
        }
        return response.experimentos[0]?.experiment_id ?? null;
      });
    } catch (error) {
      setExperimentosError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível carregar os experimentos do MLflow.',
      );
    } finally {
      setIsLoadingExperimentos(false);
    }
  }, [token]);

  const fetchRuns = useCallback(
    async (experimentId: string) => {
      setIsLoadingRuns(true);
      setRunsError(null);
      setAutoResult(null);
      try {
        const data = await listExperimentRuns(experimentId, token);
        setRunsData(data);
      } catch (error) {
        setRunsError(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível carregar as runs deste experimento.',
        );
      } finally {
        setIsLoadingRuns(false);
      }
    },
    [token],
  );

  const fetchComparativo = useCallback(async () => {
    setIsLoadingComparativo(true);
    setComparativoError(null);
    try {
      const data = await getComparativo(
        {
          agrupar_por: agruparPor,
          experiment_ids:
            selectedCompareIds.length > 0 ? selectedCompareIds : undefined,
          baseline_id: baselineId || undefined,
        },
        token,
      );
      setComparativo(data);
    } catch (error) {
      setComparativoError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível carregar o comparativo de pontuação.',
      );
    } finally {
      setIsLoadingComparativo(false);
    }
  }, [agruparPor, selectedCompareIds, baselineId, token]);

  useEffect(() => {
    void fetchExperimentos();
  }, [fetchExperimentos]);

  useEffect(() => {
    if (activeExperimentId) {
      void fetchRuns(activeExperimentId);
    } else {
      setRunsData(null);
    }
  }, [activeExperimentId, fetchRuns]);

  useEffect(() => {
    if (subTab === 'comparativo') {
      void fetchComparativo();
    }
  }, [subTab, fetchComparativo]);

  const handleToggleCompare = (experimentId: string) => {
    setSelectedCompareIds((prev) =>
      prev.includes(experimentId)
        ? prev.filter((id) => id !== experimentId)
        : [...prev, experimentId],
    );
  };

  const handleExportCsv = async (experiment: MlflowExperimento) => {
    setGlobalError(null);
    setExportingId(experiment.experiment_id);
    try {
      const { blob, filename } = await exportExperimentCsv(
        experiment.experiment_id,
        experiment.name,
        token,
      );
      triggerBlobDownload(blob, filename);
    } catch (error) {
      setGlobalError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível exportar o arquivo CSV.',
      );
    } finally {
      setExportingId(null);
    }
  };

  const handleExportActiveCsv = () => {
    if (!activeExperimentId) return;
    const activeExp = experimentos.find((e) => e.experiment_id === activeExperimentId);
    if (!activeExp) return;
    void handleExportCsv(activeExp);
  };

  const handleAvaliarAuto = async (sobrescrever: boolean, runIds?: string[]) => {
    if (!activeExperimentId) return;
    setGlobalError(null);
    setIsAutoEvaluating(true);
    setAutoResult(null);
    try {
      const result = await avaliarExperimentoAuto(
        activeExperimentId,
        { sobrescrever, run_ids: runIds ?? null },
        token,
      );
      setAutoResult(result);

      // Atualiza resumo na lista de experimentos e recarrega runs para exibir justificativas
      setExperimentos((prev) =>
        prev.map((exp) =>
          exp.experiment_id === activeExperimentId
            ? { ...exp, resumo_avaliacao: result.resumo_experimento }
            : exp,
        ),
      );

      const refreshedRuns = await listExperimentRuns(activeExperimentId, token);
      setRunsData(refreshedRuns);
    } catch (error) {
      setGlobalError(
        error instanceof ApiError
          ? error.message
          : 'Falha ao executar a avaliação automática com IA.',
      );
    } finally {
      setIsAutoEvaluating(false);
    }
  };

  const handleSaveRunEvaluation = async (
    run: MlflowRun,
    status: AvaliacaoStatus,
    observacao: string,
  ) => {
    if (!runsData) return;
    setGlobalError(null);
    setSavingRunId(run.run_id);
    try {
      const response = await salvarAvaliacaoRun(
        run.run_id,
        {
          experiment_id: runsData.experiment_id,
          experiment_name: runsData.experiment_name,
          modelo: run.modelo,
          status,
          observacao,
        },
        token,
      );

      // Atualiza imediatamente a run e o resumo do topo sem recarregar a página
      setRunsData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          resumo: {
            ...prev.resumo,
            ...response.resumo_experimento,
          },
          runs: prev.runs.map((item) =>
            item.run_id === run.run_id
              ? { ...item, avaliacao: response.avaliacao }
              : item,
          ),
        };
      });

      setExperimentos((prev) =>
        prev.map((exp) =>
          exp.experiment_id === runsData.experiment_id
            ? { ...exp, resumo_avaliacao: response.resumo_experimento }
            : exp,
        ),
      );
    } catch (error) {
      setGlobalError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível salvar a avaliação da run.',
      );
    } finally {
      setSavingRunId(null);
    }
  };

  const handleRemoveRunEvaluation = async (run: MlflowRun) => {
    if (!runsData) return;
    setGlobalError(null);
    setSavingRunId(run.run_id);
    try {
      await removerAvaliacaoRun(run.run_id, token);
      const refreshed = await listExperimentRuns(runsData.experiment_id, token);
      setRunsData(refreshed);
      setExperimentos((prev) =>
        prev.map((exp) =>
          exp.experiment_id === runsData.experiment_id
            ? { ...exp, resumo_avaliacao: refreshed.resumo }
            : exp,
        ),
      );
    } catch (error) {
      setGlobalError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível remover a avaliação da run.',
      );
    } finally {
      setSavingRunId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Cabeçalho da área dedicada de MLflow */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
            Painel MLflow
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Avaliação de Experimentos e Comparativo
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Escala: Correta ({escalaExperimentos.correta} pts) · Interpretação diferente ({escalaExperimentos.interpretacao_diferente} pts) · Incompleta ({escalaExperimentos.incompleta} pts) · Errada ({escalaExperimentos.errada} pts) · Sem contexto ({escalaExperimentos.sem_contexto} pts) · Máximo por item: {pontosMaxPorItem} pts
          </p>
        </div>

        {/* Sub-navegação do painel MLflow */}
        <div
          className="inline-flex self-start rounded-2xl border border-slate-200 bg-white p-1 shadow-sm sm:self-auto"
          role="tablist"
          aria-label="Seções do painel MLflow"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'avaliacao'}
            onClick={() => setSubTab('avaliacao')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              subTab === 'avaliacao'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Experimentos e Runs
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'comparativo'}
            onClick={() => setSubTab('comparativo')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              subTab === 'comparativo'
                ? 'bg-neutral-950 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            Comparativo
            {selectedCompareIds.length > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  subTab === 'comparativo'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {selectedCompareIds.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Erro global (ex.: exportação ou salvamento) */}
      {globalError && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <span>{globalError}</span>
          </div>
          <button
            type="button"
            onClick={() => setGlobalError(null)}
            className="text-xs font-semibold text-rose-800 underline hover:text-rose-950"
          >
            Fechar
          </button>
        </div>
      )}

      {subTab === 'avaliacao' ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 xl:col-span-3">
            <MlflowExperimentsList
              experimentos={experimentos}
              searchQuery={searchQuery}
              activeExperimentId={activeExperimentId}
              selectedCompareIds={selectedCompareIds}
              isLoading={isLoadingExperimentos}
              error={experimentosError}
              exportingId={exportingId}
              onSearchChange={setSearchQuery}
              onSelectExperiment={setActiveExperimentId}
              onToggleCompare={handleToggleCompare}
              onExportCsv={handleExportCsv}
              onRefresh={fetchExperimentos}
              onOpenComparativo={() => setSubTab('comparativo')}
            />
          </div>

          <div className="lg:col-span-8 xl:col-span-9">
            <MlflowRunEvaluator
              runsData={runsData}
              isLoading={isLoadingRuns}
              error={runsError}
              isAutoEvaluating={isAutoEvaluating}
              autoResult={autoResult}
              savingRunId={savingRunId}
              isExportingCsv={
                Boolean(activeExperimentId) && exportingId === activeExperimentId
              }
              onExportCsv={handleExportActiveCsv}
              onAvaliarAuto={handleAvaliarAuto}
              onSaveRunEvaluation={handleSaveRunEvaluation}
              onRemoveRunEvaluation={handleRemoveRunEvaluation}
            />
          </div>
        </div>
      ) : (
        <MlflowComparisonCard
          experimentos={experimentos}
          selectedExperimentIds={selectedCompareIds}
          agruparPor={agruparPor}
          baselineId={baselineId}
          comparativo={comparativo}
          isLoading={isLoadingComparativo}
          error={comparativoError}
          onAgruparPorChange={(mode) => {
            setAgruparPor(mode);
            setBaselineId('');
          }}
          onToggleExperiment={handleToggleCompare}
          onSelectAllExperiments={() =>
            setSelectedCompareIds(experimentos.map((e) => e.experiment_id))
          }
          onClearExperiments={() => setSelectedCompareIds([])}
          onBaselineChange={setBaselineId}
          onRefresh={fetchComparativo}
        />
      )}
    </div>
  );
}
