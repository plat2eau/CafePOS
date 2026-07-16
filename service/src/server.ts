import { buildApp } from './app.js'
import { loadServiceEnvFile } from './infra/config/dotenv.js'
import { loadConfig } from './infra/config/env.js'

loadServiceEnvFile()

const config = loadConfig()
const app = await buildApp(config)

try {
  await app.listen({
    host: config.SERVICE_HOST,
    port: config.SERVICE_PORT
  })
} catch (error) {
  app.log.error({ error }, 'Failed to start CafePOS service')
  process.exit(1)
}
