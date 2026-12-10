import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import fixtures from '../../test/__fixtures__/perguntarStream.json';
import { backendUrlHandler, perguntarStreamHandler } from '../../test/perguntarStream';
import { renderApp } from '../../test/renderApp';
import { server } from '../../test/server';

const PERGUNTA = 'Qual a recomendação de calagem para citros?';
const RESPOSTA_COMPLETA = fixtures.calagemCitros
  .filter((evento) => evento.tipo === 'token')
  .map((evento) => evento.conteudo)
  .join('');

async function perguntar(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Digite sua pergunta'), PERGUNTA);
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
}

function acoesDaResposta() {
  return screen.getByRole('group', { name: 'Ações da resposta' });
}

describe('Ações da resposta do agente', () => {
  const createObjectURLOriginal = URL.createObjectURL;
  const revokeObjectURLOriginal = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = createObjectURLOriginal;
    URL.revokeObjectURL = revokeObjectURLOriginal;
  });

  it('não mostra ações na mensagem de boas-vindas', () => {
    renderApp();

    expect(screen.getByText(/Sou o Agente SB100/)).toBeVisible();
    expect(screen.queryByRole('group', { name: 'Ações da resposta' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Baixar resposta' })).not.toBeInTheDocument();
  });

  it('esconde as ações durante o streaming e mostra ao concluir a resposta', async () => {
    const stream = perguntarStreamHandler(fixtures.calagemCitros, { hold: true });
    server.use(backendUrlHandler, stream.handler);
    const user = userEvent.setup();

    renderApp();
    await perguntar(user);

    expect(await screen.findByText(/saturação por bases do solo/)).toBeVisible();
    expect(screen.queryByRole('group', { name: 'Ações da resposta' })).not.toBeInTheDocument();

    stream.release();
    expect(await screen.findByText('Confiança: 86%')).toBeVisible();
    const acoes = acoesDaResposta();
    expect(within(acoes).getByRole('button', { name: 'Compartilhar' })).toBeVisible();
    expect(within(acoes).getByRole('button', { name: 'Baixar resposta' })).toBeVisible();
    expect(screen.getAllByRole('group', { name: 'Ações da resposta' })).toHaveLength(1);
  });

  it('sem compartilhamento nativo, copia o texto da resposta para a área de transferência', async () => {
    const stream = perguntarStreamHandler(fixtures.calagemCitros);
    server.use(backendUrlHandler, stream.handler);
    // userEvent.setup() instala um clipboard em memória: a API não existe no jsdom.
    // navigator.share também não existe no jsdom, o que exercita o caminho de fallback.
    const user = userEvent.setup();

    renderApp();
    await perguntar(user);
    await screen.findByText('Confiança: 86%');

    await user.click(within(acoesDaResposta()).getByRole('button', { name: 'Compartilhar' }));

    expect(
      await within(acoesDaResposta()).findByText('Resposta copiada para a área de transferência.'),
    ).toBeVisible();
    expect(await navigator.clipboard.readText()).toBe(RESPOSTA_COMPLETA);
  });

  it('baixa a resposta como arquivo markdown', async () => {
    const stream = perguntarStreamHandler(fixtures.calagemCitros);
    server.use(backendUrlHandler, stream.handler);
    // URL.createObjectURL/revokeObjectURL não existem no jsdom: o stub só registra o Blob gerado.
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:sb100-teste';
    });
    URL.revokeObjectURL = vi.fn();
    // O jsdom não implementa download nem navegação: registra o nome do arquivo e evita o clique real.
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    const user = userEvent.setup();

    renderApp();
    await perguntar(user);
    await screen.findByText('Confiança: 86%');

    await user.click(within(acoesDaResposta()).getByRole('button', { name: 'Baixar resposta' }));

    expect(await within(acoesDaResposta()).findByText('Resposta baixada.')).toBeVisible();
    expect(downloads).toEqual(['resposta-sb100.md']);
    expect(blobs).toHaveLength(1);
    expect(await blobs[0].text()).toBe(RESPOSTA_COMPLETA);
  });

  it('permite avaliar a resposta como útil ou não útil', async () => {
    const stream = perguntarStreamHandler(fixtures.calagemCitros);
    server.use(backendUrlHandler, stream.handler);
    const user = userEvent.setup();

    renderApp();
    await perguntar(user);
    await screen.findByText('Confiança: 86%');

    const util = screen.getByRole('button', { name: 'Sim, esta resposta ajudou' });
    const naoUtil = screen.getByRole('button', { name: 'Não, esta resposta não ajudou' });
    expect(util).toHaveAttribute('aria-pressed', 'false');

    await user.click(util);
    expect(util).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Obrigado pelo retorno.')).toBeVisible();

    await user.click(naoUtil);
    expect(naoUtil).toHaveAttribute('aria-pressed', 'true');
    expect(util).toHaveAttribute('aria-pressed', 'false');
  });
});
