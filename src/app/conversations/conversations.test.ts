import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createConversa,
  deleteConversa,
  getConversa,
  listConversas,
  mapApiMessagesToChatMessages,
  parseStreamMetadata,
  renameConversa,
} from './conversationsApi.ts';

test('listConversas retorna lista ordenada e envia Bearer token', async () => {
  let capturedAuth = '';
  const fetchMock: typeof fetch = async (_url, init) => {
    capturedAuth = (init?.headers as Record<string, string>)?.Authorization ?? '';
    return new Response(
      JSON.stringify({
        conversas: [
          {
            id: 'conv-1',
            titulo: 'Solo e carbono',
            profile: 'produtor_rural',
            criada_em: '2026-01-01T10:00:00Z',
            atualizada_em: '2026-01-01T10:05:00Z',
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const list = await listConversas('tok-1', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });

  assert.equal(capturedAuth, 'Bearer tok-1');
  assert.equal(list.length, 1);
  assert.equal(list[0].id, 'conv-1');
  assert.equal(list[0].titulo, 'Solo e carbono');
});

test('createConversa envia POST /conversas com body opcional', async () => {
  let capturedMethod = '';
  const fetchMock: typeof fetch = async (_url, init) => {
    capturedMethod = init?.method ?? '';
    return new Response(
      JSON.stringify({
        id: 'conv-2',
        titulo: 'Nova conversa',
        profile: 'visitante',
        criada_em: '2026-01-02T10:00:00Z',
        atualizada_em: '2026-01-02T10:00:00Z',
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const created = await createConversa(
    'tok-1',
    { titulo: 'Nova conversa', profile: 'visitante' },
    { baseUrl: 'http://localhost:8000', fetchImpl: fetchMock },
  );

  assert.equal(capturedMethod, 'POST');
  assert.equal(created.id, 'conv-2');
});

test('getConversa retorna detalhe com mensagens validadas', async () => {
  const fetchMock: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        id: 'conv-1',
        titulo: 'Solo e carbono',
        profile: 'visitante',
        criada_em: '2026-01-01T10:00:00Z',
        atualizada_em: '2026-01-01T10:05:00Z',
        mensagens: [
          {
            id: 1,
            role: 'user',
            content: 'O que é SB100?',
            referencias: null,
            confidence_score: null,
            hallucination_flag: null,
            latencias: null,
            criada_em: '2026-01-01T10:00:00Z',
          },
          {
            id: 2,
            role: 'assistant',
            content: 'SB100 é uma iniciativa científica.',
            referencias: ['SILVA, 2025.'],
            confidence_score: 0.91,
            hallucination_flag: 0,
            latencias: { total_s: 12.4, ttft_s: 1.8 },
            criada_em: '2026-01-01T10:00:12Z',
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );

  const detail = await getConversa('tok-1', 'conv-1', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });

  assert.equal(detail.mensagens.length, 2);
  const mapped = mapApiMessagesToChatMessages(detail.mensagens);
  assert.equal(mapped[0].isUser, true);
  assert.equal(mapped[0].text, 'O que é SB100?');
  assert.equal(mapped[1].isUser, false);
  assert.deepEqual(mapped[1].referencias_principais, ['SILVA, 2025.']);
  assert.equal(mapped[1].confidence_score, 0.91);
  assert.equal(mapped[1].hallucination_flag, 0);
  assert.equal(mapped[1].latencias?.total_s, 12.4);
});

test('renameConversa envia PATCH e deleteConversa envia DELETE 204', async () => {
  const calls: Array<{ method: string; url: string }> = [];
  const fetchMock: typeof fetch = async (input, init) => {
    calls.push({ method: init?.method ?? 'GET', url: String(input) });
    if (init?.method === 'PATCH') {
      return new Response(
        JSON.stringify({
          id: 'conv-1',
          titulo: 'Título renomeado',
          profile: 'visitante',
          criada_em: '2026-01-01T10:00:00Z',
          atualizada_em: '2026-01-01T11:00:00Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(null, { status: 204 });
  };

  const updated = await renameConversa('tok-1', 'conv-1', '  Título renomeado  ', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });
  assert.equal(updated.titulo, 'Título renomeado');

  await deleteConversa('tok-1', 'conv-1', {
    baseUrl: 'http://localhost:8000',
    fetchImpl: fetchMock,
  });

  assert.deepEqual(calls, [
    { method: 'PATCH', url: 'http://localhost:8000/conversas/conv-1' },
    { method: 'DELETE', url: 'http://localhost:8000/conversas/conv-1' },
  ]);
});

test('parseStreamMetadata extrai conversa_id, referencias, chunks, flag, confidence e latencias', () => {
  const meta = parseStreamMetadata({
    tipo: 'metadata',
    conversa_id: 'uuid-999',
    referencias_principais: ['REF A', 'REF B'],
    chunks: [
      { id: 'c1', score: 0.88, file: 'doc.pdf', chunk_index: 2, preview: 'trecho' },
    ],
    hallucination_flag: 0,
    confidence_score: 0.85,
    latencias: {
      vetorizacao_s: 0.5,
      recuperacao_s: 0.8,
      ttft_s: 2.1,
      geracao_s: 12.0,
      judge_s: 6.0,
      metricas_s: 7.5,
      total_s: 20.8,
    },
  });

  assert.equal(meta.conversa_id, 'uuid-999');
  assert.deepEqual(meta.referencias_principais, ['REF A', 'REF B']);
  assert.equal(meta.chunks?.length, 1);
  assert.equal(meta.hallucination_flag, 0);
  assert.equal(meta.confidence_score, 0.85);
  assert.equal(meta.latencias?.total_s, 20.8);
});
