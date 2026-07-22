import { execSync } from 'node:child_process'

const databaseUrl =
  process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test'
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
runServiceScript('config:sync')
runServiceScript('db:create-admin', {
  ADMIN_DISPLAY_NAME: 'Test Admin',
  ADMIN_EMAIL: 'admin.test@cafepos.local',
  ADMIN_PASSWORD: 'TestAdmin123!',
  ADMIN_ROLE: 'admin'
})
