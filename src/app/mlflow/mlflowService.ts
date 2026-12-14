import {
  ApiError,
  buildApiUrl,
  buildAuthHeaders,
  notifyUnauthorized,
  requestJson,
} from '../api/http.ts';
import { getBackendBaseUrl } from '../backend.ts';
import {
  buildComparativoQuery,
  extractFilenameFromDisposition,
} from './formatters.ts';
import type {
  AvaliarAutoPayload,
  AvaliarAutoResponse,
  ComparativoQueryParams,
  ComparativoResponse,
  MlflowExperimentosResponse,
  MlflowRunsResponse,
  SalvarAvaliacaoPayload,
  SalvarAvaliacaoResponse,
} from './types.ts';

interface ServiceConfig {
  baseUrl?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

export async function listExperimentos(
  token?: string | null,
  config: ServiceConfig = {},
): Promise<MlflowExperimentosResponse> {
  return requestJson<MlflowExperimentosResponse>('/mlflow/experimentos', {
    method: 'GET',
    token,
    ...config,
  });
}

export async function listExperimentRuns(
  experimentId: string,
  token?: string | null,
  config: ServiceConfig = {},
): Promise<MlflowRunsResponse> {
  return requestJson<MlflowRunsResponse>(
    `/mlflow/experimentos/${encodeURIComponent(experimentId)}/runs`,
    {
      method: 'GET',
      token,
      ...config,
    },
  );
}

export async function exportExperimentCsv(
  experimentId: string,
  fallbackName: string,
  token?: string | null,
  config: ServiceConfig = {},
): Promise<{ blob: Blob; filename: string }> {
  const { baseUrl, signal, fetchImpl = fetch } = config;
  const resolvedBaseUrl = baseUrl ?? (await getBackendBaseUrl());
  const url = buildApiUrl(
    resolvedBaseUrl,
    `/mlflow/experimentos/${encodeURIComponent(experimentId)}/export.csv`,
  );

  const headers = buildAuthHeaders(token);
  delete headers['Content-Type'];

  const response = await fetchImpl(url, {
    method: 'GET',
    headers,
    signal,
  });

  if (response.status === 401) {
    notifyUnauthorized();
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      'Não foi possível exportar o CSV deste experimento.',
    );
  }

  const blob = await response.blob();
  const filename = extractFilenameFromDisposition(
    response.headers.get('content-disposition'),
    fallbackName,
  );

  return { blob, filename };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export async function avaliarExperimentoAuto(
  experimentId: string,
  payload: AvaliarAutoPayload = {},
  token?: string | null,
  config: ServiceConfig = {},
): Promise<AvaliarAutoResponse> {
  return requestJson<AvaliarAutoResponse>(
    `/mlflow/experimentos/${encodeURIComponent(experimentId)}/avaliar-auto`,
    {
      method: 'POST',
      token,
      body: {
        sobrescrever: payload.sobrescrever ?? false,
        run_ids: payload.run_ids ?? null,
      },
      ...config,
    },
  );
}

export async function salvarAvaliacaoRun(
  runId: string,
  payload: SalvarAvaliacaoPayload,
  token?: string | null,
  config: ServiceConfig = {},
): Promise<SalvarAvaliacaoResponse> {
  return requestJson<SalvarAvaliacaoResponse>(
    `/mlflow/runs/${encodeURIComponent(runId)}/avaliacao`,
    {
      method: 'PUT',
      token,
      body: {
        experiment_id: payload.experiment_id,
        experiment_name: payload.experiment_name,
        modelo: payload.modelo,
        status: payload.status,
        observacao: payload.observacao ?? '',
      },
      ...config,
    },
  );
}

export async function removerAvaliacaoRun(
  runId: string,
  token?: string | null,
  config: ServiceConfig = {},
): Promise<void> {
  await requestJson<void>(
    `/mlflow/runs/${encodeURIComponent(runId)}/avaliacao`,
    {
      method: 'DELETE',
      token,
      ...config,
    },
  );
}

export async function getComparativo(
  params: ComparativoQueryParams = {},
  token?: string | null,
  config: ServiceConfig = {},
): Promise<ComparativoResponse> {
  const path = buildComparativoQuery(params);
  return requestJson<ComparativoResponse>(path, {
    method: 'GET',
    token,
    ...config,
  });
}
