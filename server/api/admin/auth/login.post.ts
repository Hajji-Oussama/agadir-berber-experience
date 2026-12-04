import { createLogger } from '../../../../utils/logger'
import {
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  getClientIp,
  isStudioPasswordConfigured,
  recordFailedLogin,
  setAdminSessionCookie,
  verifyPassword,
} from '../../../utils/admin/auth'

const log = createLogger('admin/auth/login')

export default defineEventHandler(async (event) => {
  const ip = getClientIp(event)
  const limit = checkLoginRateLimit(ip)
  if (!limit.allowed) {
    setResponseStatus(event, 429)
    setResponseHeader(event, 'Retry-After', String(limit.retryAfterSeconds))
    log.warn('handler', 'Rate limit triggered on admin login', { ip })
    return {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: `Too many failed attempts. Try again in ${limit.retryAfterSeconds} seconds.`,
        retryAfterSeconds: limit.retryAfterSeconds,
      },
    }
  }

  if (!isStudioPasswordConfigured(event)) {
    setResponseStatus(event, 503)
    log.error('handler', 'STUDIO_PASSWORD is not configured on the server')
    return {
      success: false,
      error: {
        code: 'STUDIO_NOT_CONFIGURED',
        message: 'CMS Studio is disabled until STUDIO_PASSWORD is configured on the server.',
      },
    }
  }

  const body = await readBody<{ password?: unknown }>(event)
  const password = body?.password
  if (!verifyPassword(password, event)) {
    const after = recordFailedLogin(ip)
    setResponseStatus(event, 401)
    log.warn('handler', 'Invalid admin password attempt', { ip, remaining: after.remaining })
    return {
      success: false,
      error: {
        code: 'INVALID_PASSWORD',
        message: 'كلمة المرور غير صحيحة / Invalid password.',
      },
    }
  }

  clearLoginFailures(ip)
  const token = createSessionToken(event)
  setAdminSessionCookie(event, token)

  return { success: true }
})
