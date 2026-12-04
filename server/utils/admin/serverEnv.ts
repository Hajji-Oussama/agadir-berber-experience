import type { H3Event } from 'h3'

/**
 * Resolve a server-only config value strictly at request/runtime.
 * Never rely on build-time `process.env` snapshots compiled into `.output`.
 */
export function readServerEnv(
  event: H3Event | undefined,
  runtimeKey: string,
  envKey: string
): string {
  const fromProcess = process.env[envKey]
  if (typeof fromProcess === 'string' && fromProcess.trim() !== '') {
    return fromProcess.trim()
  }
  if (event) {
    try {
      const cfg = useRuntimeConfig(event) as Record<string, unknown>
      const val = cfg?.[runtimeKey]
      if (typeof val === 'string' && val.trim() !== '') {
        return val.trim()
      }
    } catch {
      // Fallback outside H3 request lifecycle (e.g. direct unit tests).
    }
  }
  return ''
}
