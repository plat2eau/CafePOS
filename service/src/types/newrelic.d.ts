declare module 'newrelic' {
  export type NewRelicAttributes = Record<string, boolean | number | string | null | undefined>

  export function addCustomAttributes(attributes: NewRelicAttributes): void
  export function noticeError(error: Error, customAttributes?: NewRelicAttributes, expected?: boolean): void
  export function recordCustomEvent(eventType: string, attributes: NewRelicAttributes): void
}
