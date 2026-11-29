# Design system observado

Não existe design system formal ativo. Use estes padrões observados como baseline, confirmando no componente afetado.

## Identidade

- Marca: SB100/Science, logotipo verde em `src/assets/LogoSB100-semfundo.png`.
- Base: `slate-50` no canvas, branco nas superfícies, texto `slate-900`.
- Ação/estado positivo: `emerald-600/700/900`; existem hexadecimais legados `#059669`, `#047857`, `#4b633d`, `#3f5230`.
- Alerta de possível alucinação: `rose-100/200/900`; estado sem alerta: `emerald-100/200/900`.

## Forma e espaçamento

- Cards/painéis: borda `slate-200`, fundo branco, `rounded-2xl`, `shadow-sm`.
- Mensagens e controles principais: `rounded-3xl` ou pill.
- Espaçamento dominante: escala Tailwind 2–8; grids passam para duas colunas em `md`, shell em `lg`.
- Tipografia declarada: `Inter, system-ui, sans-serif`; Inter não é carregada pelo projeto.

## Regras de evolução

- Priorize tokens/cores Tailwind já ativos; não adicione nova cor isolada sem necessidade semântica.
- Preserve contraste WCAG AA e foco visível; cor nunca é o único indicador de estado.
- Não trate `src/styles/theme.css` como tokens ativos: ele não é importado e sua sintaxe diverge do Tailwind 3.
- Se uma mudança exigir novo padrão, proponha a menor extensão coerente e documente-a aqui somente após adoção.
