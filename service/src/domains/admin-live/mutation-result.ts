export type MutationResult =
  | { ok: true; [key: string]: unknown }
  | { ok: false; code: string; message: string; status: number }

export function mutationError(message: string, status: number, code: string): MutationResult {
  return {
    ok: false,
    status,
    code,
    message
  }
}

export function logDbTiming(_traceId: string | undefined, _label: string, _startedAt: number) {
  return undefined
}

export async function timedQuery<T>(
  traceId: string | undefined,
  label: string,
  query: Promise<T>
): Promise<T> {
  return query.finally(() => logDbTiming(traceId, label, performance.now()))
}
