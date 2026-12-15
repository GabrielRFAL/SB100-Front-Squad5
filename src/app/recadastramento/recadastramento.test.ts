import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { ApiError } from '../api/http.ts';
import {
  decidirSugestaoPerfil,
  parseAvaliacaoPerfil,
  podeAplicarPerfilSugerido,
  solicitarSugestaoPerfil,
} from './recadastramentoApi.ts';

// Respostas reais do backend (geradas pelo router recadastramento.api).
const fixtures = JSON.parse(
  readFileSync(new URL('./__fixtures__/sugestaoPerfilResponses.json', import.meta.url), 'utf8'),
);

const BASE = 'http://localhost:8000';

interface Capturado {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
}

// Fronteira de rede: fetch injetado devolve Response real com o corpo do backend.
function fetchQueResponde(corpo: unknown, status = 200) {
  const capturado: Capturado = { url: '', headers: {}, body: null };
  const fetchImpl: typeof fetch = async (url, init) => {
    capturado.url = String(url);
    capturado.headers = (init?.headers ?? {}) as Record<string, string>;
    capturado.body = init?.body ? JSON.parse(String(init.body)) : null;
    return new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return { fetchImpl, capturado };
}

test('anônimo envia perfil atual, perguntas da sessão e recusas, sem token', async () => {
  const { fetchImpl, capturado } = fetchQueResponde(fixtures.sugestaoTecnico);
  const longa = `${fixtures.perguntasTecnico[0]} ${'x'.repeat(2100)}`;
  const perguntas = [
    ...Array.from({ length: 21 }, (_, i) => `Pergunta antiga ${i}`),
    '   ',
    longa,
    ...fixtures.perguntasTecnico.slice(1),
  ];

  const avaliacao = await solicitarSugestaoPerfil(
    { tipo: 'anonimo', perfilAtual: 'visitante', perguntas, recusas: ['rec-1'] },
    null,
    { baseUrl: BASE, fetchImpl },
  );

  assert.equal(capturado.url, `${BASE}/recadastramento/perfil/sugestao`);
  assert.equal(capturado.headers.Authorization, undefined);
  const enviadas = capturado.body?.perguntas as string[];
  assert.equal(enviadas.length, 20);
  assert.deepEqual(enviadas.slice(-2), fixtures.perguntasTecnico.slice(1));
  assert.equal(enviadas[17]?.length, 2000);
  assert.equal(capturado.body?.perfil_atual, 'visitante');
  assert.equal(capturado.body?.total_perguntas, 24);
  assert.deepEqual(capturado.body?.recusas, ['rec-1']);
  assert.equal(avaliacao.status, 'SUGERIDO');
  assert.equal(avaliacao.sugestao?.perfil_sugerido, 'tecnico');
  assert.deepEqual(avaliacao.sugestao?.termos_identificados, [
    'visita técnica',
    'laudo',
    'receituário',
  ]);
});

test('logado envia só a conversa e o token, nunca as perguntas', async () => {
  const { fetchImpl, capturado } = fetchQueResponde(fixtures.sugestaoLogado);

  await solicitarSugestaoPerfil({ tipo: 'logado', conversaId: 'conv-7' }, 'tok-1', {
    baseUrl: BASE,
    fetchImpl,
  });

  assert.deepEqual(capturado.body, { conversa_id: 'conv-7' });
  assert.equal(capturado.headers.Authorization, 'Bearer tok-1');
});

test('dados insuficientes e carência não trazem sugestão', () => {
  assert.deepEqual(parseAvaliacaoPerfil(fixtures.dadosInsuficientes), {
    status: 'DADOS_INSUFICIENTES',
    sugestao: null,
  });
  assert.deepEqual(parseAvaliacaoPerfil(fixtures.emCarencia), {
    status: 'EM_CARENCIA',
    sugestao: null,
  });
});

test('rejeita resposta que sugere visitante ou tem status desconhecido', () => {
  const paraVisitante = structuredClone(fixtures.sugestaoTecnico);
  paraVisitante.sugestao.perfil_sugerido = 'visitante';

  assert.throws(() => parseAvaliacaoPerfil(paraVisitante), ApiError);
  assert.throws(() => parseAvaliacaoPerfil({ status: 'APROVADO', sugestao: null }), ApiError);
  assert.throws(() => parseAvaliacaoPerfil({ status: 'SUGERIDO', sugestao: null }), ApiError);
});

test('decisão referencia só o id da sugestão e lê o perfil vigente', async () => {
  const { fetchImpl, capturado } = fetchQueResponde(fixtures.decisaoAceita);

  const resultado = await decidirSugestaoPerfil('id/com barra', 'ACEITAR', null, {
    baseUrl: BASE,
    fetchImpl,
  });

  assert.equal(capturado.url, `${BASE}/recadastramento/perfil/sugestoes/id%2Fcom%20barra/decisao`);
  assert.deepEqual(capturado.body, { decisao: 'ACEITAR' });
  assert.deepEqual(resultado, fixtures.decisaoAceita);
});

test('conflito no aceite vira ApiError 409 com a mensagem do backend', async () => {
  const { fetchImpl } = fetchQueResponde(fixtures.conflitoAceite, 409);

  await assert.rejects(
    decidirSugestaoPerfil('s-1', 'ACEITAR', 'tok-1', { baseUrl: BASE, fetchImpl }),
    (erro: unknown) =>
      erro instanceof ApiError &&
      erro.status === 409 &&
      erro.message === 'O perfil mudou desde a sugestão. Faça uma nova avaliação.',
  );
});

test('perfil sugerido nunca volta para visitante nem repete o atual', () => {
  assert.equal(podeAplicarPerfilSugerido('visitante', 'tecnico'), true);
  assert.equal(podeAplicarPerfilSugerido('produtor_rural', 'tecnico'), true);
  assert.equal(podeAplicarPerfilSugerido('tecnico', 'visitante'), false);
  assert.equal(podeAplicarPerfilSugerido('tecnico', 'tecnico'), false);
});
