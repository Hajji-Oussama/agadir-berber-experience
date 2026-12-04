import { createLogger } from '../../../../utils/logger'
import { createStorageError, type CommitResult } from './types'

export interface GitHubClientConfig {
  token: string
  repo: string
  branch?: string
  apiBaseUrl?: string
  timeoutMs?: number
}

export interface TreeBlobChange {
  path: string
  base64Content: string
  action?: 'upsert' | 'delete'
  baseSha?: string
}

const GITHUB_API_DEFAULT = 'https://api.github.com'
const DEFAULT_TIMEOUT_MS = 20_000
const log = createLogger('admin/storage/githubClient')

export function encodeRepoPath(repoPath: string): string {
  return repoPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

export function parseRepoSlug(repo: string): { owner: string; name: string } {
  const parts = repo.trim().split('/').filter(Boolean)
  if (parts.length !== 2) {
    throw createStorageError(
      500,
      'GITHUB_CONFIG_INVALID',
      'GITHUB_REPO must follow owner/repo format.'
    )
  }
  return { owner: parts[0], name: parts[1] }
}

/** Map GitHub HTTP failures to clean domain codes without leaking credentials. */
export function mapGitHubHttpError(status: number, rawMessage: string, context: string) {
  if (status === 401) {
    return createStorageError(
      401,
      'GITHUB_UNAUTHORIZED',
      'GitHub rejected the access token (401). Verify GITHUB_TOKEN.'
    )
  }
  if (status === 403) {
    if (/rate limit/i.test(rawMessage)) {
      return createStorageError(
        429,
        'GITHUB_RATE_LIMITED',
        'GitHub API rate limit exceeded. Wait before retrying.'
      )
    }
    return createStorageError(
      403,
      'GITHUB_FORBIDDEN',
      `GitHub token lacks write permission (${context}). Ensure Contents: Read & Write is granted.`
    )
  }
  if (status === 404) {
    return createStorageError(
      404,
      'GITHUB_NOT_FOUND',
      `GitHub target not found (${context}). Check GITHUB_REPO and GITHUB_BRANCH.`
    )
  }
  if (status === 409) {
    return createStorageError(
      409,
      'SHA_CONFLICT',
      `Conflict detected on GitHub (${context}): remote content changed. Refresh before publishing.`
    )
  }
  if (status === 422) {
    return createStorageError(
      409,
      'GITHUB_UNPROCESSABLE',
      `GitHub could not apply change (${context}): ${rawMessage || 'validation or fast-forward conflict'}`
    )
  }
  if (status === 429) {
    return createStorageError(429, 'GITHUB_RATE_LIMITED', 'GitHub rate limit reached. Retry shortly.')
  }
  return createStorageError(
    status >= 500 ? 502 : status,
    'GITHUB_API_ERROR',
    `GitHub API error (${status}) during ${context}.`
  )
}

export function createGitHubClient(config: GitHubClientConfig) {
  const { owner, name } = parseRepoSlug(config.repo)
  const branch = (config.branch || 'main').trim() || 'main'
  const apiBase = (config.apiBaseUrl || GITHUB_API_DEFAULT).replace(/\/+$/, '')
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const encodedBranch = encodeURIComponent(branch)

  async function request<T>(
    endpoint: string,
    init: RequestInit = {},
    context = endpoint
  ): Promise<T> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const url = `${apiBase}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}${endpoint}`

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          Authorization: `Bearer ${config.token}`,
          'User-Agent': 'agadir-berber-experience-cms/3.1',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(init.headers || {}),
        },
      })

      if (!response.ok) {
        let message = response.statusText
        try {
          const parsed = (await response.json()) as { message?: string }
          if (parsed?.message) message = parsed.message
        } catch {
          // ignore body parse failure
        }
        const mapped = mapGitHubHttpError(response.status, message, context)
        log.warn('request', 'GitHub API non-OK response', {
          status: response.status,
          code: mapped.code,
          context,
        })
        throw mapped
      }

      if (response.status === 204) return undefined as T
      return (await response.json()) as T
    } catch (err) {
      if ((err as { code?: string; statusCode?: number })?.statusCode) {
        throw err
      }
      if ((err as Error)?.name === 'AbortError') {
        log.error('request', 'GitHub API request timed out', err, { context, timeoutMs })
        throw createStorageError(504, 'GITHUB_TIMEOUT', `GitHub request timed out (${context}).`)
      }
      log.error('request', 'GitHub network error', err, { context })
      throw createStorageError(502, 'GITHUB_NETWORK_ERROR', 'Unable to reach GitHub API.')
    } finally {
      clearTimeout(timer)
    }
  }

  /**
   * Shared atomic single-commit multi-file Git Data API writer (supports UTF-8
   * text and binary Base64 payloads interchangeably):
   * 1. GET head ref -> baseCommitSha
   * 2. GET base commit -> baseTreeSha
   * 3. Optional optimistic SHA conflict check against remote tree blobs
   * 4. POST blob per upsert file (base64 encoded)
   * 5. POST new tree (base_tree + updates/deletes)
   * 6. POST new commit
   * 7. PATCH ref (force: false -> rejects non-fast-forward conflicts with 409)
   */
  async function commitTreeChanges(
    changes: TreeBlobChange[],
    message: string
  ): Promise<CommitResult> {
    if (!Array.isArray(changes) || changes.length === 0) {
      throw createStorageError(400, 'NO_CHANGES', 'At least one change is required to commit.')
    }

    const refData = await request<{ object: { sha: string } }>(
      `/git/ref/heads/${encodedBranch}`,
      {},
      `ref:${branch}`
    )
    const headCommitSha = refData.object.sha

    const baseCommit = await request<{ tree: { sha: string } }>(
      `/git/commits/${headCommitSha}`,
      {},
      `commit:${headCommitSha}`
    )
    const baseTreeSha = baseCommit.tree.sha

    const needsShaCheck = changes.some((c) => Boolean(c.baseSha))
    if (needsShaCheck) {
      const treeRes = await request<{
        tree: Array<{ path: string; sha: string; type: string }>
      }>(`/git/trees/${baseTreeSha}?recursive=1`, {}, `tree:${baseTreeSha}`)
      const remoteShas = new Map(
        (treeRes.tree || []).filter((t) => t.type === 'blob').map((t) => [t.path, t.sha])
      )
      for (const change of changes) {
        if (!change.baseSha) continue
        const remoteSha = remoteShas.get(change.path)
        if (remoteSha && remoteSha !== change.baseSha) {
          throw createStorageError(
            409,
            'SHA_CONFLICT',
            `Conflict on ${change.path}: file changed on GitHub (${remoteSha.slice(0, 7)}) since you loaded it.`
          )
        }
      }
    }

    const treeItems: Array<{
      path: string
      mode: '100644'
      type: 'blob'
      sha: string | null
    }> = []

    for (const change of changes) {
      if (change.action === 'delete') {
        treeItems.push({ path: change.path, mode: '100644', type: 'blob', sha: null })
        continue
      }
      const blob = await request<{ sha: string }>(
        '/git/blobs',
        {
          method: 'POST',
          body: JSON.stringify({
            content: change.base64Content,
            encoding: 'base64',
          }),
        },
        `blob:${change.path}`
      )
      treeItems.push({ path: change.path, mode: '100644', type: 'blob', sha: blob.sha })
    }

    const newTree = await request<{ sha: string }>(
      '/git/trees',
      {
        method: 'POST',
        body: JSON.stringify({
          base_tree: baseTreeSha,
          tree: treeItems,
        }),
      },
      'create-tree'
    )

    const newCommit = await request<{ sha: string; html_url?: string }>(
      '/git/commits',
      {
        method: 'POST',
        body: JSON.stringify({
          message,
          tree: newTree.sha,
          parents: [headCommitSha],
        }),
      },
      'create-commit'
    )

    await request(
      `/git/refs/heads/${encodedBranch}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          sha: newCommit.sha,
          force: false,
        }),
      },
      `update-ref:${branch}`
    )

    return {
      commitSha: newCommit.sha,
      shortSha: newCommit.sha.slice(0, 7),
      commitUrl:
        newCommit.html_url ||
        `https://github.com/${owner}/${name}/commit/${newCommit.sha}`,
      mode: 'github',
      branch,
      publishedAt: new Date().toISOString(),
      filesCommitted: changes.map((c) => c.path),
    }
  }

  return {
    owner,
    name,
    branch,
    encodedBranch,
    request,
    commitTreeChanges,
  }
}
