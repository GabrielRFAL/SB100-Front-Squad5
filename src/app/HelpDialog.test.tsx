import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderApp } from '../test/renderApp';

describe('Ajuda "Como usar o Agente SB100"', () => {
  it('abre pelo cabeçalho da conversa, explica o histórico na barra lateral e fecha em "Entendi"', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(screen.getByRole('heading', { name: 'Pergunte ao Agente SB100' })).toBeVisible();
    const ajuda = screen.getByRole('button', { name: 'Ajuda: como usar o Agente SB100' });
    await user.click(ajuda);

    const dialog = await screen.findByRole('dialog', { name: 'Como usar o Agente SB100' });
    expect(within(dialog).getByText(/histórico da barra lateral/)).toBeVisible();
    expect(within(dialog).getByText(/Ao entrar com sua conta/)).toBeVisible();
    expect(within(dialog).queryByText(/neste navegador/)).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Entendi' }));

    expect(
      screen.queryByRole('dialog', { name: 'Como usar o Agente SB100' }),
    ).not.toBeInTheDocument();
    expect(ajuda).toHaveFocus();
  });
});
