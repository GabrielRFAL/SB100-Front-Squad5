# UI/UX, responsividade e acessibilidade

## Fluxos essenciais

- Chat: entrada → mensagem local → loading → resposta/erro → referências/chunks.
- Avaliador: pares separados por `;` → validação → progresso sequencial → cards → impressão.

## Estados obrigatórios quando aplicáveis

Loading identificável e anunciado, vazio orientativo, erro seguro com recuperação, sucesso/resultado e disabled com causa perceptível. Preserve a entrada do usuário quando retry for útil.

## Responsividade

- Validar pelo menos 320/375 px, tablet (~768 px) e desktop.
- Verificar ordem dos controles: atualmente a navegação vem depois do conteúdo abaixo de `lg`.
- Evitar alturas baseadas em `100vh` sem considerar cabeçalho variável e viewport dinâmica.
- Testar rolagens aninhadas, modais, textos longos, chunks, relatório e ausência de overflow horizontal.

## WCAG 2.2 AA

- Todo input precisa de label/nome acessível persistente; placeholder não substitui label.
- Foco deve ser visível e ter contraste adequado. Não remover outline sem substituto equivalente.
- Seletores de modo devem usar semântica coerente (`tabs` completa ou botões com estado exposto).
- Anunciar mudanças assíncronas com `role=status`/`aria-live` sem duplicação excessiva.
- Manter headings ordenados, botões com nomes claros, ícones decorativos ocultos e progressos com valor textual/semântico.
- Validar teclado, zoom/reflow, contraste, leitor de tela e ferramenta automatizada; nenhuma ferramenta isolada prova conformidade.
