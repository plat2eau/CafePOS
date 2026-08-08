declare module 'newrelic' {
  export type NewRelicAttributes = Record<string, boolean | number | string | null | undefined>

  export const agent: {
    collector?: {
      isConnected?: () => boolean
    }
    once: (event: 'errored' | 'started', listener: () => void) => void
    removeListener: (event: 'errored' | 'started', listener: () => void) => void
  }

  export function addCustomAttributes(attributes: NewRelicAttributes): void
  export function getBrowserTimingHeader(options?: {
    allowTransactionlessInjection?: boolean
    hasToRemoveScriptWrapper?: boolean
  }): string
  export function noticeError(error: Error, customAttributes?: NewRelicAttributes, expected?: boolean): void
  export function recordCustomEvent(eventType: string, attributes: NewRelicAttributes): void
}
