import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    hookTimeout: 45_000,
    include: ['service/tests/integration/**/*.test.ts'],
    pool: 'forks',
    testTimeout: 30_000
  }
})
