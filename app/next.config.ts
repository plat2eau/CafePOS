import type { NextConfig } from 'next'

const newRelicEnabled = process.env.NEW_RELIC_ENABLED === 'true'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: newRelicEnabled ? ['newrelic'] : [],
  webpack: (config, { isServer, nextRuntime }) => {
    if (newRelicEnabled && isServer && nextRuntime !== 'edge') {
      const loadNewRelicExternals = require('newrelic/load-externals') as (
        webpackConfig: typeof config
      ) => void

      loadNewRelicExternals(config)
    }

    return config
  }
}

export default nextConfig

