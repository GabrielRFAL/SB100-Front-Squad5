import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it } from 'vitest';

import authFixtures from '../auth/__fixtures__/authResponses.json';
import recadastroFixtures from '../recadastramento/__fixtures__/sugestaoPerfilResponses.json';
import streamFixtures from '../../test/__fixtures__/perguntarStream.json';
import { backendUrlHandler, perguntarStreamHandler } from '../../test/perguntarStream';
import { renderApp } from '../../test/renderApp';
import { API_BASE_URL, server } from '../../test/server';
import fixtures from './__fixtures__/faqResponses.json';

type Usuario = ReturnType<typeof userEvent.setup>;
type Evento = Record<string, unknown>;

const PERGUNTAS = fixtures.listaComPerguntas.perguntas;

// Fronteira de rede: GET /faq/perguntas com respostas reais do router faq.api.
function perguntasHandler(...respostas: Array<{ corpo: JsonBodyType; status?: number }>) {
  const chamadas: Array<{ url: URL; autorizacao: string | null }> = [];
  const handler = http.get(`${API_BASE_URL}/faq/perguntas`, ({ request }) => {
    chamadas.push({ url: new URL(request.url), autorizacao: request.headers.get('Authorization') });
    const { corpo, status = 200 } = respostas[Math.min(chamadas.length - 1, respostas.length - 1)];
    return HttpResponse.json(corpo, { status });
  });
  return { handler, chamadas };
}

// Fronteira de rede: POST /faq/eventos (ingestão do monitoramento).
function eventosHandler(corpo: JsonBodyType = fixtures.ingestaoAceita, status = 202) {
  const eventos: Evento[] = [];
  const lotes: Array<Record<string, unknown>> = [];
  const handler = http.post(`${API_BASE_URL}/faq/eventos`, async ({ request }) => {
    const lote = (await request.json()) as { eventos: Evento[] };
    lotes.push(lote);
    eventos.push(...lote.eventos);
    return HttpResponse.json(corpo, { status });
  });
  return { handler, eventos, lotes };
}

// Fronteiras de rede do login e do pós-resposta de usuário logado (auth e recadastramento).
const handlersDoLogado = [
  http.post(`${API_BASE_URL}/auth/login`, () => HttpResponse.json(authFixtures.loginSucesso)),
  http.get(`${API_BASE_URL}/conversas`, () => HttpResponse.json(authFixtures.conversasVazia)),
  http.post(`${API_BASE_URL}/recadastramento/perfil/sugestao`, () =>
    HttpResponse.json(recadastroFixtures.dadosInsuficientes),
  ),
];

async function entrar(user: Usuario) {
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  const login = await screen.findByRole('dialog', { name: 'Entrar no Agente SB100' });
  await user.type(within(login).getByLabelText('E-mail'), 'maria.oliveira@exemplo.com');
  await user.type(within(login).getByLabelText('Senha'), 'senha-segura');
  await user.click(within(login).getByRole('button', { name: 'Entrar' }));
  await screen.findByRole('button', { name: 'Sair da conta' });
}

async function abrirFaq(user: Usuario) {
  await user.click(screen.getByRole('button', { name: 'Perguntas Frequentes' }));
  return screen.findByRole('dialog', { name: 'Perguntas Frequentes' });
}

describe('FAQ por usuário e seu monitoramento', () => {
  it('visitante sem login não vê o botão Perguntas Frequentes', () => {
    server.use(backendUrlHandler);

    renderApp();

    expect(screen.queryByRole('button', { name: 'Perguntas Frequentes' })).not.toBeInTheDocument();
  });

  it('logado vê as próprias perguntas frequentes e, ao escolher uma, ela vai para o chat e o uso é registrado', async () => {
    const perguntas = perguntasHandler({ corpo: fixtures.listaComPerguntas });
    const ingestao = eventosHandler();
    const stream = perguntarStreamHandler(streamFixtures.calagemCitros);
    server.use(
      backendUrlHandler,
      perguntas.handler,
      ingestao.handler,
      stream.handler,
      ...handlersDoLogado,
    );
    const user = userEvent.setup();

    renderApp();
    await entrar(user);
    const modal = await abrirFaq(user);

    const lista = await within(modal).findByRole('list', { name: 'Suas perguntas frequentes' });
    const itens = within(lista).getAllByRole('button');
    expect(itens).toHaveLength(5);
    expect(itens[0]).toHaveTextContent(PERGUNTAS[0].texto);
    expect(itens[0]).toHaveTextContent('Feita 4 vezes');
    expect(perguntas.chamadas[0].autorizacao).toBe(
      `Bearer ${authFixtures.loginSucesso.access_token}`,
    );

    await user.click(itens[1]);

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Perguntas Frequentes' }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(stream.requests).toHaveLength(1));
    expect(stream.requests[0].pergunta).toBe(PERGUNTAS[1].texto);

    await waitFor(() => expect(ingestao.eventos).toHaveLength(4));
    const sessao = perguntas.chamadas[0].url.searchParams.get('sessao_faq_id');
    expect(ingestao.eventos.map((e) => e.evento)).toEqual([
      'faq_aberto',
      'faq_lista_carregada',
      'faq_pergunta_selecionada',
      'faq_fechado',
    ]);
    expect(new Set(ingestao.eventos.map((e) => e.sessao_faq_id))).toEqual(new Set([sessao]));
    expect(ingestao.eventos[1]).toMatchObject({ quantidade_itens: 5, lista_vazia: false });
    expect(ingestao.eventos[2]).toMatchObject({ pergunta_id: PERGUNTAS[1].id, posicao: 2 });
    expect(ingestao.eventos[3]).toMatchObject({ motivo: 'selecao' });
    expect(JSON.stringify(ingestao.lotes)).not.toContain(PERGUNTAS[1].texto);
    expect(JSON.stringify(ingestao.lotes)).not.toContain('maria.oliveira@exemplo.com');
  });

  it('sem histórico mostra o estado vazio e o fechamento por Esc é registrado', async () => {
    const perguntas = perguntasHandler({ corpo: fixtures.listaVazia });
    const ingestao = eventosHandler();
    server.use(backendUrlHandler, perguntas.handler, ingestao.handler, ...handlersDoLogado);
    const user = userEvent.setup();

    renderApp();
    await entrar(user);
    const modal = await abrirFaq(user);

    expect(await within(modal).findByText(/Você ainda não tem perguntas frequentes/)).toBeVisible();
    await user.keyboard('{Escape}');

    await waitFor(() => expect(ingestao.eventos).toHaveLength(3));
    expect(ingestao.eventos[1]).toMatchObject({
      evento: 'faq_lista_carregada',
      quantidade_itens: 0,
      lista_vazia: true,
    });
    expect(ingestao.eventos[2]).toMatchObject({ evento: 'faq_fechado', motivo: 'fechar' });
    expect(screen.getByRole('button', { name: 'Perguntas Frequentes' })).toHaveFocus();
  });

  it('falha ao carregar mostra o erro, permite tentar de novo e registra a falha', async () => {
    const perguntas = perguntasHandler(
      { corpo: fixtures.falhaLista.corpo, status: fixtures.falhaLista.status },
      { corpo: fixtures.listaComPerguntas },
    );
    const ingestao = eventosHandler();
    server.use(backendUrlHandler, perguntas.handler, ingestao.handler, ...handlersDoLogado);
    const user = userEvent.setup();

    renderApp();
    await entrar(user);
    const modal = await abrirFaq(user);

    expect(await within(modal).findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar suas perguntas frequentes.',
    );
    await user.click(within(modal).getByRole('button', { name: 'Tentar novamente' }));
    expect(await within(modal).findByText(PERGUNTAS[0].texto)).toBeVisible();
    await user.click(within(modal).getByRole('button', { name: 'Fechar' }));

    await waitFor(() => expect(ingestao.eventos).toHaveLength(4));
    expect(ingestao.eventos.map((e) => e.evento)).toEqual([
      'faq_aberto',
      'faq_lista_falhou',
      'faq_lista_carregada',
      'faq_fechado',
    ]);
    expect(ingestao.eventos[1]).toMatchObject({ codigo_erro: 'http_5xx' });
  });

  it('falha no envio dos eventos não aparece para o usuário nem trava o FAQ', async () => {
    const perguntas = perguntasHandler({ corpo: fixtures.listaComPerguntas });
    const ingestao = eventosHandler(
      fixtures.ingestaoInvalida.corpo,
      fixtures.ingestaoInvalida.status,
    );
    server.use(backendUrlHandler, perguntas.handler, ingestao.handler, ...handlersDoLogado);
    const user = userEvent.setup();

    renderApp();
    await entrar(user);
    let modal = await abrirFaq(user);
    await within(modal).findByText(PERGUNTAS[0].texto);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(ingestao.lotes).toHaveLength(1));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    modal = await abrirFaq(user);
    expect(await within(modal).findByText(PERGUNTAS[0].texto)).toBeVisible();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(ingestao.lotes).toHaveLength(2));
    // O descarte do primeiro lote é informado no envio seguinte (saúde da coleta).
    expect(ingestao.lotes[1].descartados_cliente).toBe(3);
  });

  it('com o monitoramento desligado no backend o FAQ funciona e nada é enviado', async () => {
    const perguntas = perguntasHandler({ corpo: fixtures.monitoramentoDesligado });
    const ingestao = eventosHandler();
    server.use(backendUrlHandler, perguntas.handler, ingestao.handler, ...handlersDoLogado);
    const user = userEvent.setup();

    renderApp();
    await entrar(user);
    const modal = await abrirFaq(user);
    expect(await within(modal).findByText(PERGUNTAS[0].texto)).toBeVisible();
    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Perguntas Frequentes' }),
      ).not.toBeInTheDocument(),
    );
    expect(ingestao.lotes).toHaveLength(0);
  });
});
