import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import fixtures from '../../test/__fixtures__/perguntarStream.json';
import { backendUrlHandler, perguntarStreamHandler } from '../../test/perguntarStream';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';

const SUGESTAO = 'Qual a recomendação de calagem para citros?';

describe('Sugestões de perguntas no chat principal', () => {
  it('ao clicar numa sugestão, envia a pergunta e mostra a resposta', async () => {
    const stream = perguntarStreamHandler(fixtures.calagemCitros);
    server.use(backendUrlHandler, stream.handler);
    const user = userEvent.setup();

    renderApp();
    const sugestoes = screen.getByRole('group', { name: 'Sugestões de perguntas' });
    await user.click(within(sugestoes).getByRole('button', { name: SUGESTAO }));

    expect(await screen.findByText('Confiança: 86%')).toBeVisible();
    expect(screen.getByText(/antecedência mínima de 60 dias/)).toBeVisible();
    expect(stream.requests[0]?.pergunta).toBe(SUGESTAO);
  });

  it('desativa as sugestões enquanto a resposta está sendo gerada', async () => {
    const stream = perguntarStreamHandler(fixtures.calagemCitros, { hold: true });
    server.use(backendUrlHandler, stream.handler);
    const user = userEvent.setup();

    renderApp();
    const sugestoes = screen.getByRole('group', { name: 'Sugestões de perguntas' });
    await user.click(within(sugestoes).getByRole('button', { name: SUGESTAO }));

    expect(await screen.findByText(/saturação por bases do solo/)).toBeVisible();
    for (const botao of within(sugestoes).getAllByRole('button')) {
      expect(botao).toBeDisabled();
    }

    stream.release();
    expect(await screen.findByText('Confiança: 86%')).toBeVisible();
    for (const botao of within(sugestoes).getAllByRole('button')) {
      expect(botao).toBeEnabled();
    }
  });
});
