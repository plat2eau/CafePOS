import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['newrelic'],
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals.push({ newrelic: 'commonjs newrelic' })
    }

    return config
  }
}

export default nextConfig

