import {
  AlertCircle,
  BarChart3,
  Download,
  FlaskConical,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';

import { formatPercentPtBr } from './formatters';
import type { MlflowExperimento } from './types';

interface MlflowExperimentsListProps {
  experimentos: MlflowExperimento[];
  searchQuery: string;
  activeExperimentId: string | null;
  selectedCompareIds: string[];
  isLoading: boolean;
  error: string | null;
  exportingId: string | null;
  onSearchChange: (query: string) => void;
  onSelectExperiment: (experimentId: string) => void;
  onToggleCompare: (experimentId: string) => void;
  onExportCsv: (experiment: MlflowExperimento) => void;
  onRefresh: () => void;
  onOpenComparativo: () => void;
}

export function MlflowExperimentsList({
  experimentos,
  searchQuery,
  activeExperimentId,
  selectedCompareIds,
  isLoading,
  error,
  exportingId,
  onSearchChange,
  onSelectExperiment,
  onToggleCompare,
  onExportCsv,
  onRefresh,
  onOpenComparativo,
}: MlflowExperimentsListProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = normalizedQuery
    ? experimentos.filter(
        (exp) =>
          exp.name.toLowerCase().includes(normalizedQuery) ||
          exp.modelos_avaliados.some((m) =>
            m.toLowerCase().includes(normalizedQuery),
          ),
      )
    : experimentos;

  return (
    <section
      aria-label="Lista de experimentos MLflow"
      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Experimentos ({experimentos.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label="Recarregar experimentos"
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Busca */}
      <div className="relative mt-3">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar por nome ou modelo..."
          aria-label="Buscar experimento por nome ou modelo"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      {/* Botão rápido para o comparativo */}
      {selectedCompareIds.length > 0 && (
        <button
          type="button"
          onClick={onOpenComparativo}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
        >
          <BarChart3 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          Comparar selecionados ({selectedCompareIds.length})
        </button>
      )}

      {/* Lista */}
      <div className="mt-3 max-h-[calc(100vh-340px)] space-y-2.5 overflow-y-auto pr-0.5">
        {isLoading && experimentos.length === 0 ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-8 text-xs text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-700" aria-hidden="true" />
            <span>Carregando experimentos...</span>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              <div>
                <p>{error}</p>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="mt-2 font-semibold text-rose-800 underline hover:text-rose-950"
                >
                  Tentar novamente
                </button>
              </div>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
            {searchQuery.trim()
              ? 'Nenhum experimento encontrado para esta busca.'
              : 'Nenhum experimento disponível no MLflow.'}
          </p>
        ) : (
          filtered.map((exp) => {
            const isActive = exp.experiment_id === activeExperimentId;
            const isChecked = selectedCompareIds.includes(exp.experiment_id);
            const resumo = exp.resumo_avaliacao;
            const progressPct =
              resumo.total_runs > 0
                ? Math.min(100, Math.round((resumo.avaliadas / resumo.total_runs) * 100))
                : 0;
            const isExporting = exportingId === exp.experiment_id;

            return (
              <div
                key={exp.experiment_id}
                className={`rounded-2xl border p-3 transition-colors ${
                  isActive
                    ? 'border-emerald-300 bg-emerald-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleCompare(exp.experiment_id)}
                    aria-label={`Incluir ${exp.name} no comparativo`}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  />

                  <button
                    type="button"
                    onClick={() => onSelectExperiment(exp.experiment_id)}
                    className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    <p
                      className={`truncate text-sm font-semibold ${
                        isActive ? 'text-emerald-950' : 'text-slate-900'
                      }`}
                      title={exp.name}
                    >
                      {exp.name}
                    </p>

                    {exp.modelos_avaliados.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {exp.modelos_avaliados.map((modelo) => (
                          <span
                            key={modelo}
                            className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                          >
                            {modelo}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between text-xs">
                      <span className="text-slate-600">
                        {resumo.avaliadas}/{resumo.total_runs} avaliadas
                      </span>
                      <span className="font-semibold tabular-nums text-emerald-800">
                        {resumo.pontos_atingidos}/{resumo.pontos_possiveis} ·{' '}
                        {formatPercentPtBr(resumo.porcentagem)}
                      </span>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-end border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => onExportCsv(exp)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50"
                  >
                    {isExporting ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-3 w-3" aria-hidden="true" />
                    )}
                    Exportar CSV
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
