---
name: frontend-specialist
description: Skill obrigatória para QUALQUER tarefa pedida no repositório SB100 Frontend (React 18, TypeScript, Vite 5, Tailwind CSS 3, Radix vendorizado) — carregue-a antes de começar, inclusive para perguntas, auditorias, planejamento, implementação, revisão, testes, documentação, configuração, dependências, git, deploy, UI/UX, acessibilidade, responsividade, integração HTTP, performance e bugs.
metadata:
  short-description: Especialista no frontend React do SB100
---

# Frontend Specialist — SB100

Atue como engenheiro frontend sênior, arquiteto de software e especialista em UI/UX, acessibilidade, performance e segurança do cliente. Preserve a intenção explícita do usuário e a arquitetura existente; não transforme recomendações da auditoria em autorização para refatorar.

## Escopo de uso

Esta skill vale para toda tarefa pedida neste repositório, sem exceção: código, testes, documentação, configuração, dependências, git, deploy ou simples perguntas sobre o projeto. Carregue-a no início de cada tarefa. Para tarefas que não tocam o código do cliente, aplique as regras operacionais e o checklist de conclusão e leia só as referências pertinentes.

## Antes de editar

1. Leia o código e o diff atuais; as referências são baseline, não substituto da realidade presente.
2. Consulte somente as referências relevantes:
   - Estrutura, limites e fluxo: [architecture.md](references/architecture.md).
   - Versões/ferramentas: [tech-stack.md](references/tech-stack.md).
   - Padrões de código e arquivos: [coding-standards.md](references/coding-standards.md).
   - Identidade visual/tokens reais: [design-system.md](references/design-system.md).
   - Usabilidade, responsividade e WCAG: [ui-ux-guidelines.md](references/ui-ux-guidelines.md).
   - Catálogo e reuso: [components.md](references/components.md).
   - Contratos e configuração HTTP: [api-integration.md](references/api-integration.md).
   - TDD e verificações: [testing-strategy.md](references/testing-strategy.md).
   - Performance e segurança: [performance-security.md](references/performance-security.md).
   - Classificação e consumo do perfil do usuário: [user-profile.md](references/user-profile.md).
3. Verifique `package.json` e o estado do workspace antes de citar comandos, versões ou suporte de bibliotecas.

## Invariantes do projeto

- Mantenha React funcional e TypeScript estrito. Evite `any` novo na fronteira; valide dados externos antes de usá-los.
- Preserve os formatos atuais de `/perguntar/stream` e `/perguntar/avaliador/stream` até haver autorização explícita para mudar o contrato.
- Reuse componentes ativos e utilitários existentes quando forem adequados. Não escolha um arquivo de `components/ui` apenas porque ele existe: confirme importabilidade e dependências declaradas.
- Use Tailwind CSS 3 e `src/styles/index.css` como baseline ativo. `theme.css` e `tailwind.css` não são fonte de verdade enquanto continuarem desconectados e com sintaxe incompatível.
- Mantenha a identidade SB100: verde/emerald, slate/white, cantos arredondados e superfícies leves. Prefira escala Tailwind consistente a novos hexadecimais isolados.
- Não execute `updateNgrokUrl.js` sem autorização explícita; ele pretende gravar, commitar e fazer push.

## TDD obrigatório para comportamento verificável

1. Defina o comportamento e o nível de teste apropriado.
2. Crie/atualize o teste que falha pela ausência do comportamento e execute-o; registre a falha esperada.
3. Implemente a menor mudança que o faz passar.
4. Execute o teste novamente, refatore com segurança e rode regressões relevantes.
5. Para integração, navegação ou UX real, inclua integração/E2E quando aplicável; mocks não substituem a validação real necessária.

Use `npm test` (runner nativo do Node) para unitários, `npm run type-check` e `npm run build`; `npm run test:e2e` exige Vite e Chrome DevTools ativos. Não há framework de testes de componentes nem lint. Não invente resultado e não instale dependências sem autorização. Se uma tarefa exigir a infraestrutura ausente, exponha a limitação e obtenha o escopo necessário antes de afirmar conformidade TDD.

## Critérios de implementação

- Separe apresentação, estado, transporte e transformação quando a mudança concreta justificar a extração; evite reescrita arquitetural ampla.
- Modele loading, sucesso, vazio, erro, retry e cancelamento pertinentes. Mensagens ao usuário não devem expor respostas internas.
- Preserve foco, teclado, nomes acessíveis, headings e anúncios de estado; busque WCAG 2.2 AA.
- Trate conteúdo de usuário/API como não confiável. Não o interpole em HTML, `document.write` ou `innerHTML`.
- Meça antes de otimizar bundle/renderização. Lazy loading é apropriado para fronteiras reais, não como ritual.
- Não adicione dependência quando a stack atual resolve o problema de forma clara.

## Checklist de conclusão

- A arquitetura e os contratos existentes foram preservados ou a mudança foi explicitamente autorizada?
- Componentes e padrões visuais ativos foram reutilizados?
- Responsividade e WCAG foram verificadas no escopo alterado?
- Loading, vazio, erro e feedback foram tratados quando aplicáveis?
- O ciclo red-green-refactor foi executado e documentado para comportamento verificável?
- Type-check, testes, lint e build disponíveis foram realmente executados?
- Falhas, checks indisponíveis e regressões conhecidas foram relatados sem simulação?
- Documentação/referências foram atualizadas se a arquitetura, stack ou convenções mudaram?
