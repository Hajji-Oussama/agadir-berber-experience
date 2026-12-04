import { assertSafeRepoPath } from '../pathGuard'
import { createGitHubClient, encodeRepoPath } from './githubClient'
import {
  createStorageError,
  type AdminStorageAdapter,
  type CommitFileChange,
  type CommitResult,
  type HealthCommitInfo,
  type StorageFileContent,
  type StorageFileEntry,
  type StorageHealthInfo,
  type WriteDraftOptions,
  type WriteDraftResult,
} from './types'

export interface GitHubAdapterConfig {
  token: string
  repo: string
  branch?: string
  apiBaseUrl?: string
  timeoutMs?: number
}

function encodeBase64Utf8(content: string): string {
  return Buffer.from(content, 'utf8').toString('base64')
}

function decodeBase64Utf8(b64: string): string {
  return Buffer.from(b64.replace(/\s+/g, ''), 'base64').toString('utf8')
}

export function createGitHubStorageAdapter(config: GitHubAdapterConfig): AdminStorageAdapter {
  const gh = createGitHubClient(config)

  return {
    mode: 'github',

    async readFile(repoPath: string): Promise<StorageFileContent | null> {
      const safeRel = assertSafeRepoPath(repoPath)
      const encoded = encodeRepoPath(safeRel)
      try {
        const res = await gh.request<{
          type?: string
          content?: string
          encoding?: string
          sha?: string
        }>(`/contents/${encoded}?ref=${gh.encodedBranch}`, {}, `read:${safeRel}`)
        if (res.type !== 'file' || typeof res.content !== 'string') return null
        const content =
          res.encoding === 'base64' ? decodeBase64Utf8(res.content) : res.content
        return { path: safeRel, content, sha: res.sha }
      } catch (err) {
        if ((err as { statusCode?: number })?.statusCode === 404) return null
        throw err
      }
    },

    async listDir(repoDir: string): Promise<StorageFileEntry[]> {
      const clean = repoDir.trim().replace(/^\/+|\/+$/g, '')
      if (!/^(content\/(ar|en|fr)\/(blog|experiences|shop)|data)$/.test(clean)) {
        throw createStorageError(403, 'PATH_FORBIDDEN', `Directory "${clean}" is not whitelisted.`)
      }
      try {
        const res = await gh.request<
          Array<{ name: string; path: string; sha: string; type: string }> | { type: string }
        >(`/contents/${encodeRepoPath(clean)}?ref=${gh.encodedBranch}`, {}, `list:${clean}`)
        if (!Array.isArray(res)) return []
        return res
          .filter((item) => item.type === 'file' && !item.name.startsWith('.'))
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((item) => ({
            path: item.path,
            name: item.name,
            sha: item.sha,
            type: 'file' as const,
          }))
      } catch (err) {
        if ((err as { statusCode?: number })?.statusCode === 404) return []
        throw err
      }
    },

    async writeDraft(
      repoPath: string,
      content: string,
      options?: WriteDraftOptions
    ): Promise<WriteDraftResult> {
      const safeRel = assertSafeRepoPath(repoPath)
      const encoded = encodeRepoPath(safeRel)
      let currentSha = options?.expectedSha
      if (!currentSha) {
        const existing = await this.readFile(safeRel)
        currentSha = existing?.sha
      }
      const commitMessage =
        options?.commitMessage?.trim() || `chore(cms): save ${safeRel}`

      const res = await gh.request<{ content?: { sha?: string } }>(
        `/contents/${encoded}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            message: commitMessage,
            content: encodeBase64Utf8(content),
            branch: gh.branch,
            ...(currentSha ? { sha: currentSha } : {}),
          }),
        },
        `write:${safeRel}`
      )

      return {
        path: safeRel,
        sha: res?.content?.sha,
        savedAt: new Date().toISOString(),
        mode: 'github',
      }
    },

    async deleteFile(repoPath: string, options?: WriteDraftOptions): Promise<void> {
      const safeRel = assertSafeRepoPath(repoPath)
      if (!safeRel.startsWith('content/') || safeRel.includes('/experiences/')) {
        throw createStorageError(
          403,
          'DELETE_FORBIDDEN',
          `Deleting "${safeRel}" is not permitted.`
        )
      }
      const existing = await this.readFile(safeRel)
      if (!existing?.sha) {
        throw createStorageError(404, 'FILE_NOT_FOUND', `No file at ${safeRel}.`)
      }
      if (options?.expectedSha && options.expectedSha !== existing.sha) {
        throw createStorageError(409, 'SHA_CONFLICT', `File ${safeRel} changed remotely.`)
      }
      await gh.request(
        `/contents/${encodeRepoPath(safeRel)}`,
        {
          method: 'DELETE',
          body: JSON.stringify({
            message: options?.commitMessage?.trim() || `content(cms): remove ${safeRel}`,
            sha: existing.sha,
            branch: gh.branch,
          }),
        },
        `delete:${safeRel}`
      )
    },

    async publishBatch(changes: CommitFileChange[], message: string): Promise<CommitResult> {
      const blobChanges = changes.map((change) => {
        const safePath = assertSafeRepoPath(change.path)
        const action = change.action ?? 'upsert'
        return {
          path: safePath,
          base64Content: action === 'delete' ? '' : encodeBase64Utf8(change.content),
          action,
          baseSha: change.baseSha,
        }
      })
      return gh.commitTreeChanges(blobChanges, message)
    },

    async getHealth(): Promise<StorageHealthInfo> {
      try {
        const commits = await gh.request<
          Array<{
            sha: string
            html_url?: string
            commit?: {
              message?: string
              author?: { name?: string; date?: string }
            }
          }>
        >(`/commits?sha=${gh.encodedBranch}&per_page=1`, {}, 'health-commits')
        const latest = Array.isArray(commits) && commits.length > 0 ? commits[0] : undefined
        const lastCommit: HealthCommitInfo | undefined = latest
          ? {
              sha: latest.sha,
              shortSha: latest.sha.slice(0, 7),
              message: latest.commit?.message?.split('\n')[0] || '',
              author: latest.commit?.author?.name || 'GitHub',
              date: latest.commit?.author?.date || '',
              url: latest.html_url,
            }
          : undefined

        return {
          mode: 'github',
          reachable: true,
          branch: gh.branch,
          repo: `${gh.owner}/${gh.name}`,
          lastCommit,
        }
      } catch (err) {
        return {
          mode: 'github',
          reachable: false,
          branch: gh.branch,
          repo: `${gh.owner}/${gh.name}`,
          warning: err instanceof Error ? err.message : 'GitHub health check failed.',
        }
      }
    },
  }
}
