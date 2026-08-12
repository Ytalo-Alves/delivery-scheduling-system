import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/routes/**/*.spec.ts', 'src/services/**/*.spec.ts'],
    coverage: {
      reporter: ['text', 'html']
    }
  }
});
