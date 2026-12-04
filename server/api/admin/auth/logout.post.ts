import { clearAdminSessionCookie } from '../../../utils/admin/auth'

export default defineEventHandler((event) => {
  clearAdminSessionCookie(event)
  return { success: true }
})
