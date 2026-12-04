import { requireAdminSession } from '../utils/admin/authGuard'

const PUBLIC_ADMIN_AUTH_PATHS = new Set([
  '/api/admin/auth/login',
  '/api/admin/auth/logout',
  '/api/admin/auth/check',
])

// Defense-in-depth gate: every /api/admin/** handler (except auth lifecycle
// endpoints) requires a valid HMAC-signed HttpOnly session before execution.
export default defineEventHandler((event) => {
  const rawUrl = event.node?.req?.url || event.path || ''
  const pathname = rawUrl.split('?')[0]
  if (!pathname.startsWith('/api/admin/')) return
  if (PUBLIC_ADMIN_AUTH_PATHS.has(pathname)) return

  try {
    requireAdminSession(event)
  } catch {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized',
      data: {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required.',
        },
      },
    })
  }
})
