import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { API_BASE_URL, server } from '../../test/server';
import { renderApp } from '../../test/renderApp';
import fixtures from './__fixtures__/authResponses.json';

// Fronteira de rede: public/backend_url.json é um arquivo estático servido junto com a SPA;
// aqui ele aponta para a origem onde os handlers da API respondem.
const backendUrlHandler = http.get('*/backend_url.json', () =>
  HttpResponse.json({ backend_url: API_BASE_URL }),
);

async function abrirLoginEPreencher(email: string, senha: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Entrar' }));

  const dialog = await screen.findByRole('dialog', { name: 'Entrar no Agente SB100' });
  await user.type(within(dialog).getByLabelText('E-mail'), email);
  await user.type(within(dialog).getByLabelText('Senha'), senha);
  await user.click(within(dialog).getByRole('button', { name: 'Entrar' }));
  return dialog;
}

describe('Login pela barra lateral', () => {
  it('após login válido, mostra o usuário e o histórico vazio na barra lateral', async () => {
    const authorizationRecebido: string[] = [];
    // Contrato consumido hoje (auditoria §4.2, não confirmado pelo backend).
    server.use(
      backendUrlHandler,
      http.post(`${API_BASE_URL}/auth/login`, () => HttpResponse.json(fixtures.loginSucesso)),
      http.get(`${API_BASE_URL}/conversas`, ({ request }) => {
        authorizationRecebido.push(request.headers.get('Authorization') ?? '');
        return HttpResponse.json(fixtures.conversasVazia);
      }),
    );

    renderApp();
    await abrirLoginEPreencher('maria.oliveira@exemplo.com', 'senha-segura');

    expect(await screen.findByText('Maria Oliveira')).toBeVisible();
    expect(
      screen.queryByRole('dialog', { name: 'Entrar no Agente SB100' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair da conta' })).toBeVisible();
    expect(await screen.findByText('Nenhuma conversa ainda')).toBeVisible();
    expect(authorizationRecebido).toContain(`Bearer ${fixtures.loginSucesso.access_token}`);
  });

  it('com credenciais inválidas (401), mantém o modal aberto e explica o erro', async () => {
    server.use(
      backendUrlHandler,
      http.post(`${API_BASE_URL}/auth/login`, () =>
        HttpResponse.json(fixtures.loginCredenciaisInvalidas, { status: 401 }),
      ),
    );

    renderApp();
    const dialog = await abrirLoginEPreencher('maria.oliveira@exemplo.com', 'senha-errada');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'E-mail ou senha incorretos. Verifique seus dados e tente novamente.',
    );
    expect(screen.queryByRole('button', { name: 'Sair da conta' })).not.toBeInTheDocument();
  });
});
