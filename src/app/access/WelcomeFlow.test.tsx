import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { backendUrlHandler } from '../../test/perguntarStream';
import type { renderApp as RenderApp } from '../../test/renderApp';
import { API_BASE_URL, server } from '../../test/server';
import authFixtures from '../auth/__fixtures__/authResponses.json';
import cadastroFixtures from './__fixtures__/cadastroResponses.json';

const BOAS_VINDAS = 'Bem-vindo ao Agente SB100';
const PERFIL = 'Vamos conhecer seu perfil';

function perfilSalvo() {
  const raw = window.localStorage.getItem('user_profile');
  return raw ? (JSON.parse(raw) as { profile: string; classificationMethod: string }) : null;
}

// Após login/cadastro, a barra lateral carrega o histórico (GET /conversas).
// Contrato consumido hoje (auditoria §4.2, não confirmado pelo backend).
const conversasVaziaHandler = http.get(`${API_BASE_URL}/conversas`, () =>
  HttpResponse.json(authFixtures.conversasVazia),
);

// profileStore guarda o perfil em memória (fallback para storage indisponível) no escopo
// do módulo. Estes testes dependem de começar sem perfil, então cada um carrega a
// aplicação com módulos novos, como numa nova visita ao site.
let renderApp: typeof RenderApp;
beforeEach(async () => {
  vi.resetModules();
  ({ renderApp } = await import('../../test/renderApp'));
});

describe('Boas-vindas no primeiro acesso', () => {
  it('sem sessão e sem perfil, pede para entrar, criar conta ou seguir como visitante', async () => {
    renderApp({ profile: null });

    const dialog = await screen.findByRole('dialog', { name: BOAS_VINDAS });
    expect(within(dialog).getByRole('button', { name: 'Entrar' })).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Criar conta' })).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Entrar como visitante' })).toBeVisible();
    expect(screen.queryByRole('dialog', { name: PERFIL })).not.toBeInTheDocument();
  });

  it('com perfil já salvo neste navegador, não mostra as boas-vindas', () => {
    renderApp();

    expect(screen.queryByRole('dialog', { name: BOAS_VINDAS })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: PERFIL })).not.toBeInTheDocument();
  });

  it('"Entrar como visitante" atribui o perfil visitante e libera o chat', async () => {
    const user = userEvent.setup();
    renderApp({ profile: null });

    const dialog = await screen.findByRole('dialog', { name: BOAS_VINDAS });
    await user.click(within(dialog).getByRole('button', { name: 'Entrar como visitante' }));

    expect(screen.queryByRole('dialog', { name: BOAS_VINDAS })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: PERFIL })).not.toBeInTheDocument();
    expect(perfilSalvo()).toMatchObject({ profile: 'visitante', classificationMethod: 'visitor' });
    expect(screen.getByText('Visitante')).toBeVisible();
  });

  it('fechar as boas-vindas com Esc equivale a entrar como visitante', async () => {
    const user = userEvent.setup();
    renderApp({ profile: null });

    await screen.findByRole('dialog', { name: BOAS_VINDAS });
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: BOAS_VINDAS })).not.toBeInTheDocument();
    expect(perfilSalvo()).toMatchObject({ profile: 'visitante', classificationMethod: 'visitor' });
  });

  it('ao criar conta, abre o modal obrigatório de perfil', async () => {
    server.use(
      backendUrlHandler,
      http.post(`${API_BASE_URL}/auth/register`, () =>
        HttpResponse.json(cadastroFixtures.cadastroSucesso, { status: 201 }),
      ),
      conversasVaziaHandler,
    );
    const user = userEvent.setup();
    renderApp({ profile: null });

    const boasVindas = await screen.findByRole('dialog', { name: BOAS_VINDAS });
    await user.click(within(boasVindas).getByRole('button', { name: 'Criar conta' }));

    const cadastro = await screen.findByRole('dialog', { name: 'Criar conta no Agente SB100' });
    await user.type(within(cadastro).getByLabelText('Nome completo'), 'João Pereira');
    await user.type(within(cadastro).getByLabelText('E-mail'), 'joao.pereira@exemplo.com');
    await user.type(within(cadastro).getByLabelText('Senha'), 'senha-segura');
    await user.click(within(cadastro).getByRole('button', { name: 'Criar conta' }));

    const perfil = await screen.findByRole('dialog', { name: PERFIL });
    expect(screen.getByText('João Pereira')).toBeInTheDocument();
    expect(perfilSalvo()).toBeNull();

    // Obrigatório: Esc não fecha nem atribui perfil.
    await user.keyboard('{Escape}');
    expect(perfil).toBeInTheDocument();
    expect(perfilSalvo()).toBeNull();
  });

  it('ao entrar com uma conta e sem perfil salvo, abre o modal de perfil', async () => {
    server.use(
      backendUrlHandler,
      http.post(`${API_BASE_URL}/auth/login`, () => HttpResponse.json(authFixtures.loginSucesso)),
      conversasVaziaHandler,
    );
    const user = userEvent.setup();
    renderApp({ profile: null });

    const boasVindas = await screen.findByRole('dialog', { name: BOAS_VINDAS });
    await user.click(within(boasVindas).getByRole('button', { name: 'Entrar' }));

    const login = await screen.findByRole('dialog', { name: 'Entrar no Agente SB100' });
    await user.type(within(login).getByLabelText('E-mail'), 'maria.oliveira@exemplo.com');
    await user.type(within(login).getByLabelText('Senha'), 'senha-segura');
    await user.click(within(login).getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('dialog', { name: PERFIL })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: BOAS_VINDAS })).not.toBeInTheDocument();
  });

  it('ao entrar com uma conta e com perfil salvo, mantém o perfil e não abre o modal', async () => {
    server.use(
      backendUrlHandler,
      http.post(`${API_BASE_URL}/auth/login`, () => HttpResponse.json(authFixtures.loginSucesso)),
      conversasVaziaHandler,
    );
    const user = userEvent.setup();
    renderApp({ profile: 'produtor_rural' });

    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    const login = await screen.findByRole('dialog', { name: 'Entrar no Agente SB100' });
    await user.type(within(login).getByLabelText('E-mail'), 'maria.oliveira@exemplo.com');
    await user.type(within(login).getByLabelText('Senha'), 'senha-segura');
    await user.click(within(login).getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Maria Oliveira')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(perfilSalvo()).toMatchObject({ profile: 'produtor_rural' });
  });

  it('se fechar o login sem concluir, volta para as boas-vindas', async () => {
    const user = userEvent.setup();
    renderApp({ profile: null });

    const boasVindas = await screen.findByRole('dialog', { name: BOAS_VINDAS });
    await user.click(within(boasVindas).getByRole('button', { name: 'Entrar' }));
    const login = await screen.findByRole('dialog', { name: 'Entrar no Agente SB100' });
    await user.click(within(login).getByRole('button', { name: 'Fechar' }));

    expect(await screen.findByRole('dialog', { name: BOAS_VINDAS })).toBeVisible();
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Entrar no Agente SB100' }),
      ).not.toBeInTheDocument(),
    );
    expect(perfilSalvo()).toBeNull();
  });
});
