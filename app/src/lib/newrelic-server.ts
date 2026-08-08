import 'server-only'

type NewRelicModule = typeof import('newrelic')

const AGENT_START_TIMEOUT_MS = 8_000
const NEXT_PRODUCTION_BUILD_PHASE = 'phase-production-build'

function canLoadNewRelicAgent(): boolean {
  return (
    process.env.NEW_RELIC_ENABLED === 'true' &&
    Boolean(process.env.NEW_RELIC_LICENSE_KEY) &&
    process.env.NEXT_PHASE !== NEXT_PRODUCTION_BUILD_PHASE
  )
}

async function waitForAgent(newrelic: NewRelicModule): Promise<void> {
  const agent = newrelic.agent

  if (!agent || agent.collector?.isConnected?.()) {
    return
  }

  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      agent.removeListener('started', done)
      agent.removeListener('errored', done)
      resolve()
    }
    const timer = setTimeout(done, AGENT_START_TIMEOUT_MS)

    agent.once('started', done)
    agent.once('errored', done)
  })
}

export async function loadNewRelicAgent(): Promise<NewRelicModule> {
  if (!canLoadNewRelicAgent()) {
    throw new Error('New Relic agent is not enabled')
  }

  const newrelic = await import('newrelic')

  await waitForAgent(newrelic)

  return newrelic
}

export async function getNewRelicBrowserTimingHeader(): Promise<string> {
  if (!canLoadNewRelicAgent()) {
    return ''
  }

  const newrelic = await loadNewRelicAgent()

  return newrelic.getBrowserTimingHeader({
    allowTransactionlessInjection: true,
    hasToRemoveScriptWrapper: true
  })
}
