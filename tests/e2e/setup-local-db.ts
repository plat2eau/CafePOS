import { execSync } from 'node:child_process'

const databaseUrl =
  process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test'
const integrationTestCafeId =
  process.env.TEST_CAFE_ID ?? '265fc61c-19ec-407c-ae38-d6c5418086e9'
function buildEnv(extraEnv: NodeJS.ProcessEnv) {
  return Object.fromEntries(
    Object.entries({
      ...process.env,
      ...extraEnv,
      DATABASE_SSL: 'false',
      DATABASE_URL: databaseUrl
    }).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  )
}

function runServiceScript(script: string, extraEnv: NodeJS.ProcessEnv = {}) {
  execSync(`npm run ${script} -w service`, {
    cwd: process.cwd(),
    env: buildEnv(extraEnv),
    stdio: 'inherit'
  })
}

runServiceScript('db:reset', {
  CONFIRM_DB_RESET: 'cafepos'
})
runServiceScript('db:provision-cafe', {
  PROVISION_CAFE_ID: integrationTestCafeId,
  PROVISION_CAFE_NAME: 'CafePOS Test Cafe',
  PROVISION_CAFE_SLUG: 'cafepos-test-cafe',
  PROVISION_CAFE_STATUS: 'active',
  PROVISION_OWNER_DISPLAY_NAME: 'Test Admin',
  PROVISION_OWNER_EMAIL: 'admin.test@cafepos.local',
  PROVISION_OWNER_PASSWORD: 'TestAdmin123!',
  PROVISION_PLAN_CODE: 'internal_demo'
})
runServiceScript('db:seed')
