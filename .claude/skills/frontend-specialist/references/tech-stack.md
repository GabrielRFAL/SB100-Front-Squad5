# Stack e ferramentas

Fonte primária: `package.json` e arquivos de configuração atuais. Reconfirme versões antes de mudanças.

| Área | Tecnologia |
|---|---|
| UI/runtime | React `^18.3.1`, React DOM `^18.3.1` |
| Linguagem | TypeScript `^5.6.2`, `strict`, target ES2020 |
| Build/dev | Vite `^5.4.1`, plugin React `^4.3.1`, porta 4173 |
| CSS ativo | Tailwind CSS `^3.4.4`, PostCSS `^8.4.35`, Autoprefixer `^10.4.19` |
| Primitivos | Radix Dialog/Separator/Slot (ativos), Tabs/Tooltip (declarados, sem consumidor); wrappers locais |
| Markdown | `react-markdown` `^10.1.0`, `remark-gfm` `^4.0.1` |
| Classes | CVA, clsx, tailwind-merge |
| Ícones | lucide-react |
| HTTP | Fetch API nativa, streaming NDJSON |
| Deploy | Vercel (`vercel.json` com rewrite SPA) |

Scripts atuais: `npm run dev`, `npm run build`, `npm run preview`, `npm test`, `npm run test:e2e` e `npm run type-check`. Não há script de lint nem framework genérico de testes de componentes.

Cuidados:

- `package-lock.json` existe localmente, mas está no `.gitignore`: o repositório (e a Vercel) instala sem lockfile versionado.
- O catálogo UI importa pacotes não declarados; confirme o grafo e o manifesto antes de reutilizar componentes inativos.
- `theme.css`/`tailwind.css` usam construções associadas a Tailwind 4 e não são importados. Não misture suas convenções ao pipeline Tailwind 3 atual.
- O ambiente observado tem Node 24, mas o projeto não declara `engines`; não trate isso como versão suportada. `npm test` depende de `--experimental-strip-types` e do glob nativo do `node --test`.
- O build atual gera um chunk JS acima de 500 kB (aviso do Vite).
- `updateNgrokUrl.js` usa CommonJS num pacote ESM e tem efeitos Git remotos; não o execute como validação comum.
