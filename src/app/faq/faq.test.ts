import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { ApiError } from '../api/http.ts';
import {
  buscarPerguntasFrequentes,
  codigoErroLista,
  enviarEventosFaq,
  parseListaPerguntasFrequentes,
} from './faqApi.ts';

// Respostas reais do backend (geradas pelo router faq.api do Mlflow-Squad4).
const fixtures = JSON.parse(
  readFileSync(new URL('./__fixtures__/faqResponses.json', import.meta.url), 'utf8'),
);

const BASE = 'http://localhost:8000';
const SESSAO = '5f0e8a3c-6b2d-4e1f-8a9b-0c1d2e3f4a5b';

interface Capturado {
  url: string;
  metodo: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
}

// Fronteira de rede: fetch injetado devolve Response real com o corpo do backend.
function fetchQueResponde(corpo: unknown, status = 200) {
  const capturado: Capturado = { url: '', metodo: '', headers: {}, body: null };
  const fetchImpl: typeof fetch = async (url, init) => {
    capturado.url = String(url);
    capturado.metodo = String(init?.method);
    capturado.headers = (init?.headers ?? {}) as Record<string, string>;
    capturado.body = init?.body ? JSON.parse(String(init.body)) : null;
    return new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return { fetchImpl, capturado };
}

test('busca as perguntas frequentes do usuário logado com a sessão do modal', async () => {
  const { fetchImpl, capturado } = fetchQueResponde(fixtures.listaComPerguntas);

  const lista = await buscarPerguntasFrequentes('token-ficticio-de-teste', SESSAO, {
    baseUrl: BASE,
    fetchImpl,
  });

  assert.equal(capturado.url, `${BASE}/faq/perguntas?sessao_faq_id=${SESSAO}`);
  assert.equal(capturado.metodo, 'GET');
  assert.equal(capturado.headers.Authorization, 'Bearer token-ficticio-de-teste');
  assert.equal(lista.escopo, 'usuario');
  assert.equal(lista.perguntas.length, 5);
  assert.deepEqual(lista.perguntas[0], fixtures.listaComPerguntas.perguntas[0]);
  assert.deepEqual(lista.monitoramento, {
    habilitado: true,
    versao_schema: 1,
    guardar_texto: false,
  });
});

test('parser descarta itens malformados e assume monitoramento desligado se faltar a flag', () => {
  const lista = parseListaPerguntasFrequentes({
    escopo: 'usuario',
    sessao_faq_id: SESSAO,
    perguntas: [
      fixtures.listaComPerguntas.perguntas[0],
      { id: 'curto', texto: 'Qual a dose anual de boro?', total: 1 },
      { id: fixtures.listaComPerguntas.perguntas[1].id, texto: '   ', total: 2 },
      '<img src=x onerror=alert(1)>',
    ],
  });

  assert.deepEqual(lista.perguntas, [fixtures.listaComPerguntas.perguntas[0]]);
  assert.equal(lista.monitoramento.habilitado, false);
  assert.equal(lista.monitoramento.guardar_texto, false);
});

test('parser rejeita resposta sem escopo conhecido', () => {
  assert.throws(
    () => parseListaPerguntasFrequentes({ ...fixtures.listaComPerguntas, escopo: 'todos' }),
    (error: unknown) => error instanceof ApiError && error.status === 500,
  );
});

test('envia o lote de eventos com o token e lê o resultado da ingestão', async () => {
  const { fetchImpl, capturado } = fetchQueResponde(fixtures.ingestaoAceita, 202);
  const lote = {
    eventos: [
      {
        evento_id: '0b6c9f5e-3a1d-4c7e-9f20-1a2b3c4d5e01',
        evento: 'faq_aberto' as const,
        versao_schema: 1,
        escopo: 'usuario' as const,
        sessao_faq_id: SESSAO,
        ocorrido_em: '2026-12-18T15:00:00.000Z',
      },
    ],
    descartados_cliente: 0,
  };

  const resultado = await enviarEventosFaq(lote, 'token-ficticio-de-teste', {
    baseUrl: BASE,
    fetchImpl,
  });

  assert.equal(capturado.url, `${BASE}/faq/eventos`);
  assert.equal(capturado.metodo, 'POST');
  assert.equal(capturado.headers.Authorization, 'Bearer token-ficticio-de-teste');
  assert.deepEqual(capturado.body, lote);
  assert.deepEqual(resultado, fixtures.ingestaoAceita);
});

test('classifica a falha de carregamento sem expor detalhes', () => {
  assert.equal(codigoErroLista(new ApiError(503, 'Erro interno')), 'http_5xx');
  assert.equal(codigoErroLista(new ApiError(401, 'Sessão expirada')), 'http_4xx');
  assert.equal(
    codigoErroLista(new ApiError(200, 'Resposta inválida do servidor.')),
    'resposta_invalida',
  );
  assert.equal(
    codigoErroLista(new ApiError(500, 'Resposta inválida das perguntas frequentes.')),
    'resposta_invalida',
  );
  assert.equal(codigoErroLista(new TypeError('Failed to fetch')), 'rede');
  assert.equal(codigoErroLista(new DOMException('tempo esgotado', 'TimeoutError')), 'timeout');
});
