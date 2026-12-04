import type { H3Event } from 'h3'
import { readServerEnv } from '../serverEnv'
import { createGitHubStorageAdapter } from './githubAdapter'
import { createLocalStorageAdapter } from './localAdapter'
import {
  createStorageError,
  type AdminStorageAdapter,
  type StorageMode,
} from './types'

export type * from './types'

interface ResolvedStorageEnv {
  requestedMode: string
  token: string
  repo: string
  branch: string
  isVercel: boolean
}

export function resolveStorageEnv(event?: H3Event): ResolvedStorageEnv {
  return {
    requestedMode: (readServerEnv(event, 'studioStorageMode', 'STUDIO_STORAGE_MODE') || 'auto').toLowerCase(),
    token: readServerEnv(event, 'githubToken', 'GITHUB_TOKEN'),
    repo: readServerEnv(event, 'githubRepo', 'GITHUB_REPO'),
    branch: readServerEnv(event, 'githubBranch', 'GITHUB_BRANCH') || 'main',
    isVercel: process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV),
  }
}

export function selectStorageMode(env: ResolvedStorageEnv): StorageMode {
  if (env.requestedMode === 'local') return 'local'
  if (env.requestedMode === 'github') return 'github'
  const hasGitHub = env.token !== '' && env.repo !== ''
  if (hasGitHub || env.isVercel) return 'github'
  return 'local'
}

export function getAdminStorage(event?: H3Event): AdminStorageAdapter {
  const env = resolveStorageEnv(event)
  const mode = selectStorageMode(env)
  if (mode === 'github') {
    if (!env.token || !env.repo) {
      throw createStorageError(
        503,
        'GITHUB_NOT_CONFIGURED',
        'GitHub storage mode is active (Vercel/github mode), but GITHUB_TOKEN or GITHUB_REPO is missing.'
      )
    }
    return createGitHubStorageAdapter({
      token: env.token,
      repo: env.repo,
      branch: env.branch,
    })
  }
  return createLocalStorageAdapter(env.branch)
}
