import { defineConfig, devices } from '@playwright/test'

const appBaseUrl = process.env.E2E_APP_BASE_URL ?? 'http://127.0.0.1:3100'
const serviceBaseUrl = process.env.E2E_SERVICE_BASE_URL ?? 'http://127.0.0.1:4100'
const databaseUrl =
  process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test'

const serviceEnv = {
  ...process.env,
  DATABASE_SSL: 'false',
  DATABASE_URL: databaseUrl,
  FRONTEND_ORIGIN: appBaseUrl,
  PORT: '4100',
  SERVICE_HOST: '127.0.0.1'
}

const appEnv = {
  ...process.env,
  BACKEND_SERVICE_URL: serviceBaseUrl,
  NEXT_PUBLIC_ADMIN_ALERT_SOUND_PATH: '',
  PRINT_TOKEN_SECRET: 'test-print-token-secret'
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000
  },
  use: {
    baseURL: appBaseUrl,
    trace: 'retain-on-failure'
  },
  webServer: [
    {
      command: 'npm run test:e2e:setup && npm run dev:service',
      env: {
        ...serviceEnv,
        ADMIN_DISPLAY_NAME: 'Test Admin',
        ADMIN_EMAIL: 'admin.test@cafepos.local',
        ADMIN_PASSWORD: 'TestAdmin123!',
        ADMIN_ROLE: 'admin',
        CONFIRM_DB_RESET: 'cafepos'
      },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      url: `${serviceBaseUrl}/ready`
    },
    {
      command: 'npm run dev -w app -- -H 127.0.0.1 -p 3100',
      env: appEnv,
      reuseExistingServer: !process.env.CI,
      timeout: 90_000,
      url: appBaseUrl
    }
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome']
      }
    }
  ]
})
