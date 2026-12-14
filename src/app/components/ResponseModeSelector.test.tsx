import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { ResponseModeProvider } from '../response-mode/ResponseModeContext';
import { ResponseModeSelector } from './ResponseModeSelector';

function renderSelector() {
  return render(
    <ResponseModeProvider>
      <p>Área fora do seletor</p>
      <button type="button">Outro botão</button>
      <ResponseModeSelector compact />
    </ResponseModeProvider>,
  );
}

async function abrirSeletor() {
  const user = userEvent.setup();
  const trigger = screen.getByRole('button', { name: /Modo de resposta/ });
  await user.click(trigger);
  expect(screen.getByRole('listbox', { name: 'Modo de resposta' })).toBeVisible();
  return { user, trigger };
}

describe('Seletor de modo de resposta', () => {
  it('fecha ao clicar fora da lista, sem alterar o modo escolhido', async () => {
    renderSelector();
    const { user, trigger } = await abrirSeletor();

    await user.click(screen.getByText('Área fora do seletor'));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAccessibleName('Modo de resposta Determinístico');
  });

  it('fecha com Esc mesmo com o foco fora da lista e devolve o foco ao botão', async () => {
    renderSelector();
    const { user, trigger } = await abrirSeletor();

    // Leva o foco para fora do seletor sem clicar (o clique já fecharia a lista).
    screen.getByRole('button', { name: 'Outro botão' }).focus();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('mantém o nome acessível do botão com o modo atual no formato compacto', async () => {
    renderSelector();
    const { user } = await abrirSeletor();

    await user.click(screen.getByRole('option', { name: /Criativo/ }));

    expect(screen.getByRole('button', { name: /Modo de resposta/ })).toHaveAccessibleName(
      'Modo de resposta Criativo',
    );
  });
});
