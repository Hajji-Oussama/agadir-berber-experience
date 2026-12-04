import {
  ADMIN_SESSION_COOKIE,
  isStudioPasswordConfigured,
  verifySessionToken,
} from '../../../utils/admin/auth'

export default defineEventHandler((event) => {
  const token = getCookie(event, ADMIN_SESSION_COOKIE)
  return {
    authenticated: verifySessionToken(token, event),
    configured: isStudioPasswordConfigured(event),
  }
})
