export type LogLevel = 'info' | 'warn' | 'error'

export interface SerializedError {
  name: string
  message: string
  code?: string
  statusCode?: number
  stack?: string
}

export interface Logger {
  info: (fn: string, message: string, meta?: Record<string, unknown>) => void
  warn: (fn: string, message: string, meta?: Record<string, unknown>) => void
  error: (fn: string, message: string, err?: unknown, meta?: Record<string, unknown>) => void
}

export function serializeError(err: unknown): SerializedError {
  if (err instanceof Error) {
    const anyErr = err as Error & { code?: string; statusCode?: number }
    const out: SerializedError = {
      name: err.name || 'Error',
      message: err.message || 'Unknown error',
    }
    if (typeof anyErr.code === 'string') out.code = anyErr.code
    if (typeof anyErr.statusCode === 'number') out.statusCode = anyErr.statusCode
    if (import.meta.dev && err.stack) out.stack = err.stack
    return out
  }
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>
    return {
      name: typeof rec.name === 'string' ? rec.name : 'NonErrorObject',
      message: typeof rec.message === 'string' ? rec.message : JSON.stringify(rec),
      statusCode: typeof rec.statusCode === 'number' ? rec.statusCode : undefined,
      code: typeof rec.code === 'string' ? rec.code : undefined,
    }
  }
  return {
    name: 'UnknownError',
    message: typeof err === 'string' ? err : String(err ?? 'Unknown error'),
  }
}

export function createLogger(context: string): Logger {
  const formatTag = (fn: string) => `[${context} -> ${fn}]`

  return {
    info(fn: string, message: string, meta?: Record<string, unknown>) {
      if (!import.meta.dev) return
      if (meta && Object.keys(meta).length > 0) {
        console.info(`${formatTag(fn)} ${message}`, meta)
      } else {
        console.info(`${formatTag(fn)} ${message}`)
      }
    },

    warn(fn: string, message: string, meta?: Record<string, unknown>) {
      if (meta && Object.keys(meta).length > 0) {
        console.warn(`${formatTag(fn)} ${message}`, meta)
      } else {
        console.warn(`${formatTag(fn)} ${message}`)
      }
    },

    error(fn: string, message: string, err?: unknown, meta?: Record<string, unknown>) {
      const payload: Record<string, unknown> = {}
      if (err !== undefined) payload.cause = serializeError(err)
      if (meta) Object.assign(payload, meta)

      if (Object.keys(payload).length > 0) {
        console.error(`${formatTag(fn)} ${message}`, payload)
      } else {
        console.error(`${formatTag(fn)} ${message}`)
      }
    },
  }
}
