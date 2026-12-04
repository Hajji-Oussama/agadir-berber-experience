import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { createLogger } from '../../../utils/logger'
import { readServerEnv } from './serverEnv'

export const ADMIN_SESSION_COOKIE = 'admin_session'

const TOKEN_DOMAIN = 'agadir-berbere-studio-session-v2'
const SESSION_TTL_MS = 12 * 60 * 60 * 1000 // 12 hours
const RATE_LIMIT_MAX_ATTEMPTS = 5
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000 // 15 minutes

const log = createLogger('admin/authGuard')

// Cryptographically random per-process fallback when STUDIO_SESSION_SECRET is
// unset (never hardcoded; warns operators on health check because serverless
// cold starts rotate ephemeral secrets).
let ephemeralProcessSecret: string | null = null
let warnedEphemeralSecret = false

export interface AuthError extends Error {
  statusCode: number
  code: string
}

export interface RateLimitCheck {
  allowed: boolean
  retryAfterSeconds: number
  remaining: number
}

interface FailureRecord {
  timestamps: number[]
}

const loginFailures = new Map<string, FailureRecord>()

function authError(statusCode: number, code: string, message: string): AuthError {
  const err = new Error(message) as AuthError
  err.statusCode = statusCode
  err.code = code
  return err
}

export function isStudioPasswordConfigured(event?: H3Event): boolean {
  return readServerEnv(event, 'studioPassword', 'STUDIO_PASSWORD').length > 0
}

export function hasExplicitSessionSecret(event?: H3Event): boolean {
  return readServerEnv(event, 'studioSessionSecret', 'STUDIO_SESSION_SECRET').length > 0
}

function getSessionSecret(event?: H3Event): string {
  const configured = readServerEnv(event, 'studioSessionSecret', 'STUDIO_SESSION_SECRET')
  if (configured !== '') return configured
  if (!ephemeralProcessSecret) {
    ephemeralProcessSecret = randomBytes(32).toString('hex')
  }
  if (!warnedEphemeralSecret) {
    warnedEphemeralSecret = true
    log.warn(
      'getSessionSecret',
      'STUDIO_SESSION_SECRET is not set; using ephemeral per-process CSPRNG secret.'
    )
  }
  return ephemeralProcessSecret
}

/** Constant-time SHA-256 normalized digest equality prevents length/timing leaks. */
function constantTimeEqualStrings(a: string, b: string): boolean {
  const digestA = createHash('sha256').update(a, 'utf8').digest()
  const digestB = createHash('sha256').update(b, 'utf8').digest()
  return timingSafeEqual(digestA, digestB)
}

function signPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`${TOKEN_DOMAIN}:${payload}`, 'utf8')
    .digest('base64url')
}

export function createSessionToken(eventOrLegacy?: H3Event | string, ttlMs = SESSION_TTL_MS): string {
  const event = typeof eventOrLegacy === 'object' ? eventOrLegacy : undefined
  const secret = getSessionSecret(event)
  const iat = Date.now()
  const exp = iat + Math.max(1000, ttlMs)
  const nonce = randomBytes(12).toString('hex')
  const payload = `${iat}.${exp}.${nonce}`
  const sig = signPayload(payload, secret)
  return `${payload}.${sig}`
}

export function verifySessionToken(
  token: unknown,
  event?: H3Event,
  nowMs = Date.now()
): boolean {
  if (typeof token !== 'string' || token === '' || !isStudioPasswordConfigured(event)) {
    return false
  }
  const parts = token.split('.')
  if (parts.length !== 4) return false
  const [iatRaw, expRaw, nonce, sig] = parts
  if (!/^\d+$/.test(iatRaw) || !/^\d+$/.test(expRaw) || !/^[a-f0-9]{16,64}$/.test(nonce) || !sig) {
    return false
  }
  const iat = Number(iatRaw)
  const exp = Number(expRaw)
  if (!Number.isSafeInteger(iat) || !Number.isSafeInteger(exp) || exp <= iat || nowMs >= exp) {
    return false
  }
  const payload = `${iatRaw}.${expRaw}.${nonce}`
  const expectedSig = signPayload(payload, getSessionSecret(event))
  const providedBuf = Buffer.from(sig, 'utf8')
  const expectedBuf = Buffer.from(expectedSig, 'utf8')
  if (providedBuf.length !== expectedBuf.length) return false
  return timingSafeEqual(providedBuf, expectedBuf)
}

export function verifyPassword(candidate: unknown, event?: H3Event): boolean {
  if (typeof candidate !== 'string' || candidate === '') return false
  const expected = readServerEnv(event, 'studioPassword', 'STUDIO_PASSWORD')
  if (expected === '') return false
  return constantTimeEqualStrings(candidate, expected)
}

export function requireAdminSession(event: H3Event): void {
  const token = getCookie(event, ADMIN_SESSION_COOKIE)
  if (!verifySessionToken(token, event)) {
    throw authError(401, 'UNAUTHORIZED', 'Authentication required.')
  }
}

export function getClientIp(event: H3Event): string {
  const forwarded = getRequestHeader(event, 'x-forwarded-for')
  if (typeof forwarded === 'string' && forwarded.trim() !== '') {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = getRequestHeader(event, 'x-real-ip')
  if (typeof realIp === 'string' && realIp.trim() !== '') return realIp.trim()
  const remote = event.node?.req?.socket?.remoteAddress
  return typeof remote === 'string' && remote.trim() !== '' ? remote.trim() : 'unknown'
}

function pruneFailureRecord(ip: string, nowMs: number): FailureRecord {
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS
  const current = loginFailures.get(ip)
  if (!current) {
    return { timestamps: [] }
  }
  const fresh = current.timestamps.filter((ts) => ts > cutoff)
  if (fresh.length === 0) {
    loginFailures.delete(ip)
    return { timestamps: [] }
  }
  current.timestamps = fresh
  return current
}

export function checkLoginRateLimit(ip: string, nowMs = Date.now()): RateLimitCheck {
  // Periodic sweep keeps memory bounded on long-lived servers.
  if (loginFailures.size > 500) {
    for (const key of loginFailures.keys()) {
      pruneFailureRecord(key, nowMs)
    }
  }
  const record = pruneFailureRecord(ip, nowMs)
  const count = record.timestamps.length
  if (count >= RATE_LIMIT_MAX_ATTEMPTS) {
    const oldest = record.timestamps[0] ?? nowMs
    const retryMs = Math.max(1000, oldest + RATE_LIMIT_WINDOW_MS - nowMs)
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryMs / 1000),
      remaining: 0,
    }
  }
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, RATE_LIMIT_MAX_ATTEMPTS - count),
  }
}

export function recordFailedLogin(ip: string, nowMs = Date.now()): RateLimitCheck {
  const record = pruneFailureRecord(ip, nowMs)
  record.timestamps.push(nowMs)
  loginFailures.set(ip, record)
  return checkLoginRateLimit(ip, nowMs)
}

export function clearLoginFailures(ip: string): void {
  loginFailures.delete(ip)
}

export function resetAllRateLimitsForTests(): void {
  loginFailures.clear()
}

export function isHttpsRequest(event: H3Event): boolean {
  const proto = getRequestHeader(event, 'x-forwarded-proto')
  if (typeof proto === 'string' && proto.toLowerCase().includes('https')) return true
  const socket = event.node?.req?.socket as { encrypted?: boolean } | undefined
  return socket?.encrypted === true
}

export function setAdminSessionCookie(event: H3Event, token: string): void {
  setCookie(event, ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
    secure: isHttpsRequest(event),
  })
}

export function clearAdminSessionCookie(event: H3Event): void {
  deleteCookie(event, ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: isHttpsRequest(event),
  })
}
