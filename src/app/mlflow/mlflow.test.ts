import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildComparativoQuery,
  extractFilenameFromDisposition,
  formatPercentPtBr,
  formatSignedDecimalPtBr,
  formatSignedInt,
} from './formatters.ts';
import {
  avaliarExperimentoAuto,
  exportExperimentCsv,
  getComparativo,
  listExperimentRuns,
  listExperimentos,
  removerAvaliacaoRun,
  salvarAvaliacaoRun,
} from './mlflowService.ts';

test('formatters formatam porcentagens e ganhos em PT-BR corretamente', () => {
  assert.equal(formatPercentPtBr(72.73), '72,73%');
  assert.equal(formatPercentPtBr(81.2), '81,20%');
  assert.equal(formatSignedInt(14), '+14');
  assert.equal(formatSignedInt(-3), '-3');
  assert.equal(formatSignedInt(0), '0');
  assert.equal(formatSignedDecimalPtBr(8.48), '+8,48');
  assert.equal(formatSignedDecimalPtBr(-1.5), '-1,50');
  assert.equal(formatSignedDecimalPtBr(0), '0,00');
});

test('extractFilenameFromDisposition extrai filename ou usa fallback seguro', () => {
  assert.equal(
    extractFilenameFromDisposition('attachment; filename="Metricas_E07.csv"', 'fallback'),
    'Metricas_E07.csv',
  );
  assert.equal(
    extractFilenameFromDisposition("attachment; filename*=UTF-8''Metricas_SB100.csv", 'fallback'),
    'Metricas_SB100.csv',
  );
  assert.equal(
    extractFilenameFromDisposition(null, 'E07 021'),
    'Metricas_E07_021.csv',
  );
});

test('buildComparativoQuery monta query string limpa para /mlflow/comparativo', () => {
  assert.equal(buildComparativoQuery(), '/mlflow/comparativo');
  assert.equal(
    buildComparativoQuery({
      agrupar_por: 'modelo',
      experiment_ids: ['exp1', 'exp2'],
      baseline_id: 'llama3.1:8b',
    }),
    '/mlflow/comparativo?agrupar_por=modelo&experiment_ids=exp1%2Cexp2&baseline_id=llama3.1%3A8b',
  );
});

test('listExperimentos e listExperimentRuns enviam ngrok header e Bearer quando logado', async () => {
  const captured: Array<{ url: string; headers: Record<string, string> }> = [];
  const fetchMock: typeof fetch = async (input, init) => {
    const url = String(input);
    captured.push({
      url,
      headers: (init?.headers as Record<string, string>) ?? {},
    });

    if (url.endsWith('/mlflow/experimentos')) {
      return new Response(
        JSON.stringify({
          escala: { correta: 10, interpretacao_diferente: 7, incompleta: 5, errada: 3, sem_contexto: 3 },
          pontos_max_por_item: 10,
          experimentos: [
            {
              experiment_id: '10',
              name: 'Baseline',
              lifecycle_stage: 'active',
              criado_em: '2026-01-01T00:00:00Z',
              atualizado_em: '2026-01-01T01:00:00Z',
              modelos_avaliados: ['llama3.1:8b'],
              resumo_avaliacao: {
                total_runs: 10,
                avaliadas: 10,
                erradas: 1,
                incompletas: 2,
                corretas: 7,
                pontos_atingidos: 23,
                pontos_possiveis: 30,
                porcentagem: 76.67,
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(
      JSON.stringify({
        experiment_id: '10',
        experiment_name: 'Baseline',
        modelos: ['llama3.1:8b'],
        escala: { correta: 10, interpretacao_diferente: 7, incompleta: 5, errada: 3, sem_contexto: 3 },
        resumo: {
          total_runs: 1,
          avaliadas: 0,
          erradas: 0,
          incompletas: 0,
          corretas: 0,
          pontos_atingidos: 0,
          pontos_possiveis: 0,
          pontos_possiveis_total: 3,
          porcentagem: 0,
          porcentagem_sobre_total: 0,
        },
        runs: [
          {
            ordem: 1,
            run_id: 'run-1',
            run_name: 'SB100_RAG',
            status_mlflow: 'FINISHED',
            inicio: '2026-01-01T00:00:00Z',
            modelo: 'llama3.1:8b',
            pergunta: 'Pergunta teste',
            resposta: 'Resposta teste',
            ground_truth: 'Gabarito teste',
            params: {},
            metrics: { confidence_score: 0.85, hallucination_flag: 0 },
            avaliacao: null,
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const exps = await listExperimentos('tok-mlflow', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });
  assert.equal(exps.experimentos.length, 1);
  assert.equal(captured[0].headers['ngrok-skip-browser-warning'], 'true');
  assert.equal(captured[0].headers.Authorization, 'Bearer tok-mlflow');

  const runs = await listExperimentRuns('10', null, {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });
  assert.equal(runs.runs[0].run_id, 'run-1');
  assert.equal(captured[1].headers['ngrok-skip-browser-warning'], 'true');
  assert.equal(captured[1].headers.Authorization, undefined);
});

test('salvarAvaliacaoRun (PUT), removerAvaliacaoRun (DELETE) e avaliarExperimentoAuto (POST) funcionam', async () => {
  const methods: string[] = [];
  const fetchMock: typeof fetch = async (_input, init) => {
    const method = init?.method ?? 'GET';
    methods.push(method);

    if (method === 'PUT') {
      return new Response(
        JSON.stringify({
          avaliacao: {
            run_id: 'run-1',
            status: 'correta',
            pontos: 10,
            observacao: 'Ótima',
            avaliado_por: 'user@sb100.org',
            atualizado_em: '2026-01-01T02:00:00Z',
          },
          resumo_experimento: {
            total_runs: 1,
            avaliadas: 1,
            erradas: 0,
            incompletas: 0,
            corretas: 1,
            pontos_atingidos: 10,
            pontos_possiveis: 10,
            porcentagem: 100,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (method === 'DELETE') {
      return new Response(null, { status: 204 });
    }

    return new Response(
      JSON.stringify({
        experiment_id: '10',
        experiment_name: 'Baseline',
        modelo_avaliador: 'openai/gpt-oss-120b',
        avaliadas_agora: 1,
        puladas: 0,
        erros: [],
        resumo_experimento: {
          total_runs: 1,
          avaliadas: 1,
          erradas: 0,
          incompletas: 0,
          corretas: 1,
          pontos_atingidos: 10,
          pontos_possiveis: 10,
          porcentagem: 100,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const saved = await salvarAvaliacaoRun(
    'run-1',
    {
      experiment_id: '10',
      experiment_name: 'Baseline',
      modelo: 'llama3.1:8b',
      status: 'correta',
      observacao: 'Ótima',
    },
    'tok-1',
    { baseUrl: 'http://localhost:8000', fetchImpl: fetchMock },
  );
  assert.equal(saved.avaliacao.pontos, 10);

  await removerAvaliacaoRun('run-1', 'tok-1', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });

  const autoRes = await avaliarExperimentoAuto(
    '10',
    { sobrescrever: false },
    'tok-1',
    { baseUrl: 'http://localhost:8000', fetchImpl: fetchMock },
  );
  assert.equal(autoRes.avaliadas_agora, 1);
  assert.deepEqual(methods, ['PUT', 'DELETE', 'POST']);
});

test('exportExperimentCsv e getComparativo retornam blob/filename e comparativo estruturado', async () => {
  const fetchMock: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('/export.csv')) {
      return new Response('col1,col2\n1,2\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="Metricas_Baseline.csv"',
        },
      });
    }

    return new Response(
      JSON.stringify({
        agrupar_por: 'experimento',
        escala: { correta: 10, interpretacao_diferente: 7, incompleta: 5, errada: 3, sem_contexto: 3 },
        pontos_max_por_item: 10,
        itens: [
          {
            id: 'exp1',
            label: 'Baseline (Antes)',
            modelos: ['llama3.1:8b'],
            experimentos: ['Baseline (Antes)'],
            total_runs: 55,
            avaliadas: 55,
            erradas: 10,
            incompletas: 15,
            corretas: 30,
            pontos_atingidos: 120,
            pontos_possiveis: 165,
            porcentagem: 72.73,
          },
        ],
        resumo: {
          maior_pontuacao: 120,
          maior_porcentagem: 72.73,
          melhor_item: 'Baseline (Antes)',
          baseline_item: 'Baseline (Antes)',
          ganho_sobre_baseline: 0,
          pontos_percentuais: 0,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const csv = await exportExperimentCsv('10', 'Baseline', 'tok-1', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });
  assert.equal(csv.filename, 'Metricas_Baseline.csv');
  assert.equal(await csv.blob.text(), 'col1,col2\n1,2\n');

  const comp = await getComparativo(
    { agrupar_por: 'experimento', experiment_ids: ['exp1'] },
    'tok-1',
    { baseUrl: 'http://localhost:8000', fetchImpl: fetchMock },
  );
  assert.equal(comp.itens[0].pontos_atingidos, 120);
  assert.equal(comp.resumo.maior_pontuacao, 120);
});

test('salvarAvaliacaoRun aceita status sem_contexto e preserva contador no resumo', async () => {
  let sentBody = '';
  const fetchMock: typeof fetch = async (_input, init) => {
    sentBody = String(init?.body ?? '');
    return new Response(
      JSON.stringify({
        avaliacao: {
          run_id: 'run-sc',
          status: 'sem_contexto',
          pontos: 0,
          observacao: 'Abstenção correta sem alucinação',
          avaliado_por: 'user@sb100.org',
          atualizado_em: '2026-01-01T02:00:00Z',
        },
        resumo_experimento: {
          total_runs: 1,
          avaliadas: 1,
          erradas: 0,
          sem_contexto: 1,
          incompletas: 0,
          corretas: 0,
          pontos_atingidos: 0,
          pontos_possiveis: 10,
          porcentagem: 0,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const saved = await salvarAvaliacaoRun(
    'run-sc',
    {
      experiment_id: '10',
      experiment_name: 'Baseline',
      modelo: 'llama3.1:8b',
      status: 'sem_contexto',
      observacao: 'Abstenção correta sem alucinação',
    },
    'tok-1',
    { baseUrl: 'http://localhost:8000', fetchImpl: fetchMock },
  );

  assert.equal(JSON.parse(sentBody).status, 'sem_contexto');
  assert.equal(saved.avaliacao.status, 'sem_contexto');
  assert.equal(saved.avaliacao.pontos, 0);
  assert.equal(saved.resumo_experimento.sem_contexto, 1);
});
