import { loadNewRelicAgent } from './lib/newrelic-server'

export async function register() {
  if (
    process.env.NEW_RELIC_ENABLED !== 'true' ||
    process.env.NEXT_RUNTIME !== 'nodejs' ||
    process.env.NEXT_PHASE === 'phase-production-build'
  ) {
    return
  }

  await loadNewRelicAgent().catch(() => undefined)
}
