import type { ComparativoQueryParams } from './types.ts';

export function formatPercentPtBr(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(2).replace('.', ',')}%`;
}

export function formatSignedInt(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  if (safe > 0) return `+${safe}`;
  return String(safe);
}

export function formatSignedDecimalPtBr(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const formatted = Math.abs(safe).toFixed(2).replace('.', ',');
  if (safe > 0) return `+${formatted}`;
  if (safe < 0) return `-${formatted}`;
  return formatted;
}

export function extractFilenameFromDisposition(
  contentDisposition: string | null,
  fallbackName: string,
): string {
  if (contentDisposition) {
    const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;\r\n]+)/i);
    if (utf8Match?.[1]) {
      try {
        return decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
      } catch {
        return utf8Match[1].trim().replace(/^["']|["']$/g, '');
      }
    }

    const plainMatch = contentDisposition.match(/filename=([^;\r\n]+)/i);
    if (plainMatch?.[1]) {
      return plainMatch[1].trim().replace(/^["']|["']$/g, '');
    }
  }

  const sanitized = fallbackName
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'experimento';
  return `Metricas_${sanitized}.csv`;
}

export function buildComparativoQuery(params: ComparativoQueryParams = {}): string {
  const searchParams = new URLSearchParams();

  if (params.agrupar_por) {
    searchParams.set('agrupar_por', params.agrupar_por);
  }

  if (params.experiment_ids && params.experiment_ids.length > 0) {
    searchParams.set('experiment_ids', params.experiment_ids.join(','));
  }

  if (params.baseline_id && params.baseline_id.trim()) {
    searchParams.set('baseline_id', params.baseline_id.trim());
  }

  const query = searchParams.toString();
  return query ? `/mlflow/comparativo?${query}` : '/mlflow/comparativo';
}
