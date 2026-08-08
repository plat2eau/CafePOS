import type { NextConfig } from 'next'

const newRelicEnabled = process.env.NEW_RELIC_ENABLED === 'true'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: newRelicEnabled ? ['newrelic'] : [],
  async redirects() {
    return [
      {
        source: '/',
        destination: '/admin/login',
        permanent: true
      }
    ]
  },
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

