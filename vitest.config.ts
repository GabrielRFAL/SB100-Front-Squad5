import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config';

// Vitest roda os testes de interface (*.test.tsx) em jsdom.
// Os testes unitários *.test.ts continuam no runner nativo do Node (npm run test:unit).
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.tsx'],
      setupFiles: ['./src/test/setup.ts'],
      restoreMocks: true,
    },
  }),
);
