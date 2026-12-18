import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { ApiError } from '../api/http.ts';
import { criarColetorFaq } from './monitoramentoFaq.ts';
import type { LoteEventosFaq, ResultadoIngestaoFaq } from './types.ts';

const fixtures = JSON.parse(
  readFileSync(new URL('./__fixtures__/faqResponses.json', import.meta.url), 'utf8'),
);
// Contrato v1 compartilhado com o backend (mesma cópia em tests/fixtures/faq/).
const contrato = JSON.parse(
  readFileSync(new URL('./__fixtures__/contratoEventosV1.json', import.meta.url), 'utf8'),
);

const SESSAO = '5f0e8a3c-6b2d-4e1f-8a9b-0c1d2e3f4a5b';
const PERGUNTA = fixtures.listaComPerguntas.perguntas[0];
const ACEITO: ResultadoIngestaoFaq = fixtures.ingestaoAceita;

function idsSequenciais() {
  let n = 0;
  return () => `0b6c9f5e-3a1d-4c7e-9f20-1a2b3c4d5e${String(++n).padStart(2, '0')}`;
}

// Fronteira de rede: `enviar` faz o papel do POST /faq/eventos, respondendo em sequência.
function enviarQueResponde(...respostas: Array<ResultadoIngestaoFaq | Error>) {
  const lotes: LoteEventosFaq[] = [];
  const enviar = async (lote: LoteEventosFaq) => {
    lotes.push(structuredClone(lote));
    const resposta = respostas[Math.min(lotes.length - 1, respostas.length - 1)];
    if (resposta instanceof Error) throw resposta;
    return resposta;
  };
  return { enviar, lotes };
}

function coletor(enviar: (lote: LoteEventosFaq) => Promise<ResultadoIngestaoFaq>) {
  const esperas: number[] = [];
  const instancia = criarColetorFaq({
    enviar,
    gerarId: idsSequenciais(),
    agora: () => new Date('2026-12-18T15:00:00.000Z'),
    sleep: async (ms) => {
      esperas.push(ms);
    },
  });
  return { instancia, esperas };
}

function usoCompleto(instancia: ReturnType<typeof criarColetorFaq>) {
  instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  instancia.configurar(fixtures.listaComPerguntas.monitoramento);
  instancia.registrar(SESSAO, {
    evento: 'faq_lista_carregada',
    quantidade_itens: 5,
    lista_vazia: false,
  });
  instancia.registrar(SESSAO, {
    evento: 'faq_pergunta_selecionada',
    pergunta_id: PERGUNTA.id,
    posicao: 1,
    texto_pergunta: PERGUNTA.texto,
  });
  instancia.registrar(SESSAO, { evento: 'faq_fechado', duracao_ms: 7420, motivo: 'selecao' });
}

test('monta os eventos no formato do contrato v1 e envia num lote só', async () => {
  const { enviar, lotes } = enviarQueResponde(ACEITO);
  const { instancia } = coletor(enviar);

  usoCompleto(instancia);
  await instancia.enviarPendentes();

  assert.equal(lotes.length, 1);
  const [lote] = lotes;
  assert.equal(lote.descartados_cliente, 0);
  assert.deepEqual(
    lote.eventos.map((e) => e.evento),
    ['faq_aberto', 'faq_lista_carregada', 'faq_pergunta_selecionada', 'faq_fechado'],
  );
  const chavesDoContrato = new Map<string, string[]>(
    contrato.lote.eventos.map((e: Record<string, unknown>) => [
      String(e.evento),
      Object.keys(e).sort(),
    ]),
  );
  for (const evento of lote.eventos) {
    assert.deepEqual(Object.keys(evento).sort(), chavesDoContrato.get(evento.evento));
    assert.equal(evento.versao_schema, 1);
    assert.equal(evento.escopo, 'usuario');
    assert.equal(evento.sessao_faq_id, SESSAO);
    assert.equal(evento.ocorrido_em, '2026-12-18T15:00:00.000Z');
  }
  assert.equal(new Set(lote.eventos.map((e) => e.evento_id)).size, 4);
});

test('nunca envia o texto da pergunta se o backend não autorizou', async () => {
  const { enviar, lotes } = enviarQueResponde(ACEITO);
  const { instancia } = coletor(enviar);

  usoCompleto(instancia);
  await instancia.enviarPendentes();

  const payload = JSON.stringify(lotes[0]);
  assert.equal(payload.includes(PERGUNTA.texto), false);
  for (const proibido of ['email', 'nome', 'token', 'usuario_id', 'Maria Oliveira']) {
    assert.equal(payload.includes(proibido), false, proibido);
  }
});

test('envia o texto da pergunta só quando o backend informa guardar_texto', async () => {
  const { enviar, lotes } = enviarQueResponde(ACEITO);
  const { instancia } = coletor(enviar);

  instancia.configurar(fixtures.listaComTextoPermitido.monitoramento);
  instancia.registrar(SESSAO, {
    evento: 'faq_pergunta_selecionada',
    pergunta_id: PERGUNTA.id,
    posicao: 1,
    texto_pergunta: PERGUNTA.texto,
  });
  await instancia.enviarPendentes();

  const [evento] = lotes[0].eventos;
  assert.equal(
    evento.evento === 'faq_pergunta_selecionada' && evento.texto_pergunta,
    PERGUNTA.texto,
  );
});

test('com o monitoramento desligado descarta a fila e não chama a rede', async () => {
  const { enviar, lotes } = enviarQueResponde(ACEITO);
  const { instancia } = coletor(enviar);

  instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  instancia.configurar(fixtures.monitoramentoDesligado.monitoramento);
  instancia.registrar(SESSAO, { evento: 'faq_fechado', duracao_ms: 1000, motivo: 'fechar' });
  await instancia.enviarPendentes();

  assert.equal(lotes.length, 0);
});

test('para de enviar quando a ingestão responde habilitado: false', async () => {
  const { enviar, lotes } = enviarQueResponde(fixtures.ingestaoDesligada);
  const { instancia } = coletor(enviar);

  instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  await instancia.enviarPendentes();
  instancia.registrar(SESSAO, { evento: 'faq_fechado', duracao_ms: 1000, motivo: 'fechar' });
  await instancia.enviarPendentes();

  assert.equal(lotes.length, 1);
});

test('falha temporária é reenviada com espera crescente e o mesmo evento_id', async () => {
  const { enviar, lotes } = enviarQueResponde(
    new TypeError('Failed to fetch'),
    new ApiError(503, fixtures.falhaPersistencia.corpo.detail),
    ACEITO,
  );
  const { instancia, esperas } = coletor(enviar);

  instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  await instancia.enviarPendentes();

  assert.equal(lotes.length, 3);
  assert.deepEqual(esperas, [500, 1000]);
  assert.deepEqual(lotes[0], lotes[2]);
});

test('depois de 3 tentativas descarta o lote, nunca lança e informa os descartes no próximo envio', async () => {
  const { enviar, lotes } = enviarQueResponde(
    new TypeError('Failed to fetch'),
    new TypeError('Failed to fetch'),
    new TypeError('Failed to fetch'),
    ACEITO,
  );
  const { instancia } = coletor(enviar);

  instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  instancia.registrar(SESSAO, { evento: 'faq_fechado', duracao_ms: 1000, motivo: 'fechar' });
  await instancia.enviarPendentes();
  instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  await instancia.enviarPendentes();

  assert.equal(lotes.length, 4);
  assert.equal(lotes[3].descartados_cliente, 2);
  assert.equal(lotes[3].eventos.length, 1);
});

test('erro 4xx não é reenviado: o lote é descartado e contado', async () => {
  const { enviar, lotes } = enviarQueResponde(
    new ApiError(422, fixtures.ingestaoInvalida.corpo.detail),
    ACEITO,
  );
  const { instancia, esperas } = coletor(enviar);

  instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  await instancia.enviarPendentes();
  instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  await instancia.enviarPendentes();

  assert.equal(lotes.length, 2);
  assert.deepEqual(esperas, []);
  assert.equal(lotes[1].descartados_cliente, 1);
});

test('divide filas grandes em lotes de até 50 eventos', async () => {
  const { enviar, lotes } = enviarQueResponde(ACEITO);
  const { instancia } = coletor(enviar);

  for (let i = 0; i < 120; i += 1) instancia.registrar(SESSAO, { evento: 'faq_aberto' });
  await instancia.enviarPendentes();

  assert.deepEqual(
    lotes.map((l) => l.eventos.length),
    [50, 50, 20],
  );
});
