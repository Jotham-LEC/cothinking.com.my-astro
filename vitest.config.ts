import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The content checks parse every page's Markdown: slow on a busy machine.
  test: { include: ['garden/tests/**/*.test.ts', 'tests/**/*.test.ts'], testTimeout: 20_000 },
});
