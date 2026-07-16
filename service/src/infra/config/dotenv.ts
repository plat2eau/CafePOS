import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { config as loadDotenv } from 'dotenv'

const currentFilePath = fileURLToPath(import.meta.url)
const serviceRoot = resolve(dirname(currentFilePath), '../../..')
const envPath = resolve(serviceRoot, '.env')

export function loadServiceEnvFile(): void {
  if (existsSync(envPath)) {
    loadDotenv({ path: envPath })
  }
}
