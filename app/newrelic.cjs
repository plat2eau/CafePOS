'use strict'

const newRelicEnabled = process.env.NEW_RELIC_ENABLED === 'true'

exports.config = {
  app_name: [process.env.NEW_RELIC_APP_NAME || 'CafePOS App'],
  agent_enabled: newRelicEnabled,
  license_key: process.env.NEW_RELIC_LICENSE_KEY,
  distributed_tracing: {
    enabled: true
  },
  logging: {
    level: process.env.NEW_RELIC_LOG_LEVEL || 'info'
  },
  opentelemetry: {
    enabled: true
  },
  instrumentation: {
    http: {
      enabled: false
    },
    next: {
      enabled: false
    },
    timers: {
      enabled: false
    },
    undici: {
      enabled: false
    }
  },
  allow_all_headers: true,
  attributes: {
    exclude: [
      'request.headers.cookie',
      'request.headers.authorization',
      'request.headers.proxyAuthorization',
      'request.headers.setCookie*',
      'response.headers.cookie',
      'response.headers.authorization',
      'response.headers.proxyAuthorization',
      'response.headers.setCookie*'
    ]
  }
}
