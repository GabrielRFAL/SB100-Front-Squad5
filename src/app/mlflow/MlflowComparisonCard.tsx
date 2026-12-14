import { AlertCircle, BarChart3, Check, Loader2, RefreshCw } from 'lucide-react';

import {
  formatPercentPtBr,
  formatSignedDecimalPtBr,
  formatSignedInt,
} from './formatters';
import type {
  ComparativoAgrupamento,
  ComparativoItem,
  ComparativoResponse,
  MlflowExperimento,
} from './types';

interface MlflowComparisonCardProps {
  experimentos: MlflowExperimento[];
  selectedExperimentIds: string[];
  agruparPor: ComparativoAgrupamento;
  baselineId: string;
  comparativo: ComparativoResponse | null;
  isLoading: boolean;
  error: string | null;
  onAgruparPorChange: (mode: ComparativoAgrupamento) => void;
  onToggleExperiment: (id: string) => void;
  onSelectAllExperiments: () => void;
  onClearExperiments: () => void;
  onBaselineChange: (id: string) => void;
  onRefresh: () => void;
}

const NON_BASELINE_BAR_COLORS = [
  'bg-emerald-500',
  'bg-teal-500',
  'bg-green-500',
  'bg-cyan-500',
];

function getBarColor(
  item: ComparativoItem,
  index: number,
  effectiveBaselineId: string | null,
): string {
  const isBaseline =
    effectiveBaselineId !== null ? item.id === effectiveBaselineId : index === 0;
  if (isBaseline) {
    return 'bg-slate-400';
  }
  const colorIndex = Math.max(0, index - 1) % NON_BASELINE_BAR_COLORS.length;
  return NON_BASELINE_BAR_COLORS[colorIndex];
}

export function MlflowComparisonCard({
  experimentos,
  selectedExperimentIds,
  agruparPor,
  baselineId,
  comparativo,
  isLoading,
  error,
  onAgruparPorChange,
  onToggleExperiment,
  onSelectAllExperiments,
  onClearExperiments,
  onBaselineChange,
  onRefresh,
}: MlflowComparisonCardProps) {
  const itens = comparativo?.itens ?? [];
  const resumo = comparativo?.resumo ?? null;
  const effectiveBaselineId =
    baselineId || (itens.length > 0 ? itens[0].id : null);

  return (
    <div className="space-y-5">
      {/* Controles do comparativo */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Configuração do comparativo
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Escolha o agrupamento, os experimentos incluídos e a referência de baseline.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Toggle Por Experimento | Agrupado por Modelo */}
            <div
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
              role="tablist"
              aria-label="Agrupamento do comparativo"
            >
              <button
                type="button"
                role="tab"
                aria-selected={agruparPor === 'experimento'}
                onClick={() => onAgruparPorChange('experimento')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  agruparPor === 'experimento'
                    ? 'bg-white text-emerald-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Por Experimento
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={agruparPor === 'modelo'}
                onClick={() => onAgruparPorChange('modelo')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  agruparPor === 'modelo'
                    ? 'bg-white text-emerald-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Agrupado por Modelo
              </button>
            </div>

            {/* Seletor de Baseline */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="mlflow-baseline-select"
                className="text-xs font-semibold text-slate-600"
              >
                Baseline:
              </label>
              <select
                id="mlflow-baseline-select"
                value={baselineId}
                onChange={(e) => onBaselineChange(e.target.value)}
                disabled={itens.length === 0}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50"
              >
                <option value="">Automático (1º item)</option>
                {itens.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Atualizar comparativo"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Atualizar
            </button>
          </div>
        </div>

        {/* Multi-seleção de experimentos */}
        {experimentos.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                Experimentos no comparativo ({selectedExperimentIds.length}/{experimentos.length})
              </span>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={onSelectAllExperiments}
                  className="font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                >
                  Selecionar todos
                </button>
                <button
                  type="button"
                  onClick={onClearExperiments}
                  className="font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                >
                  Limpar
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {experimentos.map((exp) => {
                const checked = selectedExperimentIds.includes(exp.experiment_id);
                return (
                  <button
                    key={exp.experiment_id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => onToggleExperiment(exp.experiment_id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                      checked
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                        checked
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                    </span>
                    <span className="max-w-[220px] truncate">{exp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Erro */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Card Dark de Comparativo Visual (inspirado na imagem de referência) */}
      <section
        aria-label="Comparativo de pontuação"
        className="rounded-2xl border border-neutral-800 bg-neutral-950 p-6 text-white shadow-lg sm:p-8"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-white">
              {agruparPor === 'modelo'
                ? 'Pontuação por modelo'
                : 'Pontuação dos testes'}
            </h3>
            {comparativo?.escala && (
              <p className="mt-1 text-xs text-slate-400">
                Escala: Correta ({comparativo.escala.correta}) · Interpretação diferente ({comparativo.escala.interpretacao_diferente}) · Incompleta ({comparativo.escala.incompleta}) · Errada ({comparativo.escala.errada}) · Sem contexto ({comparativo.escala.sem_contexto})
              </p>
            )}
          </div>
          {isLoading && (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" aria-hidden="true" />
              Atualizando...
            </span>
          )}
        </div>

        {isLoading && itens.length === 0 ? (
          <div className="flex items-center justify-center py-14 text-sm text-slate-400">
            <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-emerald-400" aria-hidden="true" />
            Carregando comparativo de pontuação...
          </div>
        ) : itens.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <BarChart3 className="h-10 w-10 text-slate-600" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-300">
              Nenhum dado disponível para o comparativo.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Selecione experimentos com runs avaliadas para visualizar as barras de pontuação.
            </p>
          </div>
        ) : (
          <>
            {/* Barras horizontais */}
            <div className="mt-6 space-y-6">
              {itens.map((item, index) => {
                const widthPct = Math.min(Math.max(item.porcentagem, 0), 100);
                const barColor = getBarColor(item, index, effectiveBaselineId);
                const isBaseline =
                  effectiveBaselineId !== null
                    ? item.id === effectiveBaselineId
                    : index === 0;

                return (
                  <div key={item.id}>
                    <div className="flex items-baseline justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-100 sm:text-base">
                          {item.label}
                        </span>
                        {isBaseline && (
                          <span className="shrink-0 rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Baseline
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 text-base font-semibold tabular-nums text-white sm:text-lg">
                        {item.pontos_atingidos}/{item.pontos_possiveis}
                      </span>
                    </div>

                    <div
                      className="mt-2.5 h-3.5 w-full overflow-hidden rounded-full bg-neutral-800/90"
                      role="progressbar"
                      aria-label={`${item.label}: ${formatPercentPtBr(item.porcentagem)}`}
                      aria-valuenow={Math.round(widthPct)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium tabular-nums text-slate-300">
                        {formatPercentPtBr(item.porcentagem)}
                      </span>
                      <span
                        className="text-slate-400"
                        title={`${item.corretas} corretas, ${item.interpretacoes_diferentes ?? 0} interpretações diferentes, ${item.incompletas} incompletas, ${item.sem_contexto ?? 0} sem contexto, ${item.erradas} erradas`}
                      >
                        {item.corretas} corretas · {item.interpretacoes_diferentes ?? 0} interpretações diferentes ·{' '}
                        {item.incompletas} incompletas · {item.sem_contexto ?? 0} sem contexto ·{' '}
                        {item.erradas} erradas (
                        {item.avaliadas}/{item.total_runs} avaliadas)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Rodapé com os 3 KPIs grandes */}
            {resumo && (
              <div className="mt-8 grid grid-cols-1 gap-6 border-t border-neutral-800 pt-6 sm:grid-cols-3">
                <div>
                  <p className="text-3xl font-bold tabular-nums text-emerald-400">
                    {resumo.maior_pontuacao}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">Maior pontuação</p>
                </div>

                <div>
                  <p className="text-3xl font-bold tabular-nums text-white">
                    {formatSignedInt(resumo.ganho_sobre_baseline)}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">Ganho sobre baseline</p>
                </div>

                <div>
                  <p className="text-3xl font-bold tabular-nums text-white">
                    {formatSignedDecimalPtBr(resumo.pontos_percentuais)}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">Pontos percentuais</p>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
