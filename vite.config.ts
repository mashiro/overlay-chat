import { defineConfig } from 'vite-plus'
export default defineConfig({
  fmt: {
    semi: false,
    singleQuote: true,
    ignorePatterns: [
      'extension/**',
      '.wxt/**',
      '.output/**',
      'pnpm-lock.yaml',
      '.agents/skills/**',
    ],
  },
  lint: {
    overrides: [
      {
        files: ['src/sites/**/*.ts', 'src/comments/**/*.ts', 'src/start.ts'],
        rules: {
          'no-restricted-globals': ['error', 'setInterval'],
          'no-restricted-properties': [
            'error',
            { object: 'window', property: 'setInterval' },
            { object: 'document', property: 'querySelectorAll' },
            { object: 'doc', property: 'querySelectorAll' },
          ],
        },
      },
    ],
    ignorePatterns: ['extension/**', '.wxt/**', '.output/**'],
  },
  test: { include: ['tests/**/*.test.ts'] },
})
