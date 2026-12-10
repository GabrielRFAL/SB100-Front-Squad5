import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import fixtures from '../../test/__fixtures__/perguntarStream.json';
import { backendUrlHandler, perguntarStreamHandler } from '../../test/perguntarStream';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';

describe('Indicador de status no cabeçalho', () => {
  it('mostra "Online", passa a "Digitando..." durante a resposta e volta a "Online"', async () => {
    const stream = perguntarStreamHandler(fixtures.calagemCitros, { hold: true });
    server.use(backendUrlHandler, stream.handler);
    const user = userEvent.setup();

    renderApp();
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('status')).toHaveTextContent('Online');

    await user.type(
      screen.getByLabelText('Digite sua pergunta'),
      'Qual a recomendação de calagem para citros?',
    );
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(await screen.findByText(/saturação por bases do solo/)).toBeVisible();
    expect(within(header).getByRole('status')).toHaveTextContent('Digitando...');

    stream.release();
    expect(await screen.findByText('Confiança: 86%')).toBeVisible();
    expect(within(header).getByRole('status')).toHaveTextContent('Online');
  });
});
