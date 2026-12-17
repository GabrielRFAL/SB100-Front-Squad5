import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { describe, expect, it } from 'vitest';

import authFixtures from '../auth/__fixtures__/authResponses.json';
import streamFixtures from '../../test/__fixtures__/perguntarStream.json';
import { backendUrlHandler, perguntarStreamHandler } from '../../test/perguntarStream';
import { renderApp } from '../../test/renderApp';
import { API_BASE_URL, server } from '../../test/server';
import fixtures from './__fixtures__/sugestaoPerfilResponses.json';

type Usuario = ReturnType<typeof userEvent.setup>;

const PERGUNTAS = fixtures.perguntasTecnico;
const SUGESTAO_ID = fixtures.sugestaoTecnico.sugestao.id;

// Fronteira de rede: simula POST /recadastramento/perfil/sugestao com respostas
// reais do backend (fixture gerada pelo router recadastramento.api).
function sugestaoHandler(respostas: JsonBodyType[]) {
  const corpos: Array<Record<string, unknown>> = [];
  const autorizacoes: Array<string | null> = [];
  const handler = http.post(
    `${API_BASE_URL}/recadastramento/perfil/sugestao`,
    async ({ request }) => {
      corpos.push((await request.json()) as Record<string, unknown>);
      autorizacoes.push(request.headers.get('Authorization'));
      return HttpResponse.json(respostas[Math.min(corpos.length - 1, respostas.length - 1)]);
    },
  );
  return { handler, corpos, autorizacoes };
}

// Fronteira de rede: simula POST /recadastramento/perfil/sugestoes/{id}/decisao.
function decisaoHandler(resposta: JsonBodyType, status = 200) {
  const chamadas: Array<{ url: string; corpo: Record<string, unknown> }> = [];
  const handler = http.post(
    `${API_BASE_URL}/recadastramento/perfil/sugestoes/:id/decisao`,
    async ({ request }) => {
      chamadas.push({ url: request.url, corpo: (await request.json()) as Record<string, unknown> });
      return HttpResponse.json(resposta, { status });
    },
  );
  return { handler, chamadas };
}

async function perguntar(user: Usuario, texto: string, respostasEsperadas: number) {
  await user.type(screen.getByLabelText('Digite sua pergunta'), texto);
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  await waitFor(() =>
    expect(screen.getAllByText('Confiança: 86%')).toHaveLength(respostasEsperadas),
  );
}

async function perguntarTres(user: Usuario) {
  for (const [indice, pergunta] of PERGUNTAS.entries()) {
    await perguntar(user, pergunta, indice + 1);
  }
}

describe('Recadastramento do perfil pelas perguntas', () => {
  it('não consulta o backend antes de 3 perguntas e não abre o modal com dados insuficientes', async () => {
    const stream = perguntarStreamHandler(streamFixtures.calagemCitros);
    const sugestao = sugestaoHandler([fixtures.dadosInsuficientes]);
    server.use(backendUrlHandler, stream.handler, sugestao.handler);
    const user = userEvent.setup();

    renderApp({ profile: 'visitante' });
    await perguntar(user, PERGUNTAS[0], 1);
    await perguntar(user, PERGUNTAS[1], 2);
    expect(sugestao.corpos).toHaveLength(0);

    await perguntar(user, PERGUNTAS[2], 3);
    await waitFor(() => expect(sugestao.corpos).toHaveLength(1));
    expect(screen.queryByRole('dialog', { name: 'Sugestão de perfil' })).not.toBeInTheDocument();
  });

  it('sinaliza o perfil indicado e, ao aceitar, usa o novo perfil na próxima pergunta', async () => {
    const stream = perguntarStreamHandler(streamFixtures.calagemCitros);
    const sugestao = sugestaoHandler([fixtures.sugestaoTecnico, fixtures.dadosInsuficientes]);
    const decisao = decisaoHandler(fixtures.decisaoAceita);
    server.use(backendUrlHandler, stream.handler, sugestao.handler, decisao.handler);
    const user = userEvent.setup();

    renderApp({ profile: 'visitante' });
    await perguntarTres(user);

    const modal = await screen.findByRole('dialog', { name: 'Sugestão de perfil' });
    expect(modal).toHaveTextContent(
      'Pelas suas perguntas, o perfil Técnico parece mais adequado para você.',
    );
    expect(modal).toHaveTextContent('Seu perfil atual é Visitante.');
    const termos = within(modal).getByRole('list', {
      name: 'Termos identificados nas suas perguntas',
    });
    expect(within(termos).getByText('visita técnica')).toBeVisible();
    expect(sugestao.corpos[0]).toEqual({
      perfil_atual: 'visitante',
      perguntas: PERGUNTAS,
      total_perguntas: 3,
      recusas: [],
    });
    expect(sugestao.autorizacoes[0]).toBeNull();

    await user.click(within(modal).getByRole('button', { name: 'Mudar para Técnico' }));

    expect(await screen.findByText('Seu perfil agora é Técnico.')).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Sugestão de perfil' })).not.toBeInTheDocument();
    expect(decisao.chamadas).toEqual([
      {
        url: `${API_BASE_URL}/recadastramento/perfil/sugestoes/${SUGESTAO_ID}/decisao`,
        corpo: { decisao: 'ACEITAR' },
      },
    ]);
    await perguntar(user, 'E a dose de boro para laranjeira?', 4);
    expect(stream.requests[3]?.profile).toBe('tecnico');
  });

  it('recusar mantém o perfil e informa a recusa na próxima avaliação', async () => {
    const stream = perguntarStreamHandler(streamFixtures.calagemCitros);
    const sugestao = sugestaoHandler([fixtures.sugestaoTecnico, fixtures.emCarencia]);
    const decisao = decisaoHandler({ ...fixtures.decisaoRecusada, id: SUGESTAO_ID });
    server.use(backendUrlHandler, stream.handler, sugestao.handler, decisao.handler);
    const user = userEvent.setup();

    renderApp({ profile: 'visitante' });
    await perguntarTres(user);
    const modal = await screen.findByRole('dialog', { name: 'Sugestão de perfil' });
    await user.click(within(modal).getByRole('button', { name: 'Manter perfil atual' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Sugestão de perfil' })).not.toBeInTheDocument(),
    );
    expect(decisao.chamadas[0]?.corpo).toEqual({ decisao: 'RECUSAR' });
    await perguntar(user, 'E a dose de boro para laranjeira?', 4);
    expect(stream.requests[3]?.profile).toBe('visitante');
    await waitFor(() => expect(sugestao.corpos).toHaveLength(2));
    expect(sugestao.corpos[1]?.recusas).toEqual([SUGESTAO_ID]);
    expect(screen.queryByRole('dialog', { name: 'Sugestão de perfil' })).not.toBeInTheDocument();
  });

  it('logado envia só a conversa e o token; aceite em revisão não troca o perfil', async () => {
    const eventos = streamFixtures.calagemCitros.map((evento) =>
      evento.tipo === 'metadata' ? { ...evento, conversa_id: 'conv-maria-1' } : evento,
    );
    const stream = perguntarStreamHandler(eventos);
    const sugestao = sugestaoHandler([fixtures.sugestaoLogado, fixtures.dadosInsuficientes]);
    const decisao = decisaoHandler(fixtures.decisaoAguardandoRevisao);
    server.use(
      backendUrlHandler,
      stream.handler,
      sugestao.handler,
      decisao.handler,
      http.post(`${API_BASE_URL}/auth/login`, () => HttpResponse.json(authFixtures.loginSucesso)),
      http.get(`${API_BASE_URL}/conversas`, () => HttpResponse.json(authFixtures.conversasVazia)),
    );
    const user = userEvent.setup();

    renderApp({ profile: 'visitante' });
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    const login = await screen.findByRole('dialog', { name: 'Entrar no Agente SB100' });
    await user.type(within(login).getByLabelText('E-mail'), 'maria.oliveira@exemplo.com');
    await user.type(within(login).getByLabelText('Senha'), 'senha-segura');
    await user.click(within(login).getByRole('button', { name: 'Entrar' }));
    await screen.findByRole('button', { name: 'Sair da conta' });

    await perguntar(user, PERGUNTAS[0], 1);
    const modal = await screen.findByRole('dialog', { name: 'Sugestão de perfil' });
    expect(sugestao.corpos[0]).toEqual({ conversa_id: 'conv-maria-1' });
    expect(sugestao.autorizacoes[0]).toBe(`Bearer ${authFixtures.loginSucesso.access_token}`);

    await user.click(within(modal).getByRole('button', { name: 'Mudar para Técnico' }));

    expect(
      await screen.findByText('Sua mudança de perfil foi enviada para revisão.'),
    ).toBeVisible();
    await perguntar(user, PERGUNTAS[1], 2);
    expect(stream.requests[1]?.profile).toBe('visitante');
  });

  it('conflito no aceite explica o motivo e mantém o perfil atual', async () => {
    const stream = perguntarStreamHandler(streamFixtures.calagemCitros);
    const sugestao = sugestaoHandler([fixtures.sugestaoTecnico, fixtures.dadosInsuficientes]);
    const decisao = decisaoHandler(fixtures.conflitoAceite, 409);
    server.use(backendUrlHandler, stream.handler, sugestao.handler, decisao.handler);
    const user = userEvent.setup();

    renderApp({ profile: 'visitante' });
    await perguntarTres(user);
    const modal = await screen.findByRole('dialog', { name: 'Sugestão de perfil' });
    await user.click(within(modal).getByRole('button', { name: 'Mudar para Técnico' }));

    expect(await within(modal).findByRole('alert')).toHaveTextContent(
      'O perfil mudou desde a sugestão. Faça uma nova avaliação.',
    );
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Sugestão de perfil' })).not.toBeInTheDocument(),
    );
    expect(decisao.chamadas).toHaveLength(1);
    await perguntar(user, 'E a dose de boro para laranjeira?', 4);
    expect(stream.requests[3]?.profile).toBe('visitante');
  });
});
