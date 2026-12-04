import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { access, mkdir, readdir, readFile, rename, stat } from 'node:fs/promises'
import path from 'node:path'
import { createLogger } from '../../../../utils/logger'
import { atomicWriteFile } from '../fileOps'
import { assertSafeRepoPath, findProjectRoot } from '../pathGuard'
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

const GIT_TIMEOUT_MS = 30_000
const log = createLogger('admin/storage/local')

let isPublishingLocal = false

function sha1Hex(content: string): string {
  return createHash('sha1').update(content, 'utf8').digest('hex')
}

function normalizeRepoDir(dirPath: string): string {
  const clean = dirPath.trim().replace(/^\/+|\/+$/g, '')
  if (
    clean === '' ||
    clean.includes('\0') ||
    clean.includes('\\') ||
    clean.includes('..') ||
    /^[A-Za-z]:/.test(clean)
  ) {
    throw createStorageError(400, 'INVALID_PATH', `Invalid directory path: ${dirPath}`)
  }
  if (!/^(content\/(ar|en|fr)\/(blog|experiences|shop)|data)$/.test(clean)) {
    throw createStorageError(403, 'PATH_FORBIDDEN', `Directory "${clean}" is not whitelisted.`)
  }
  return clean
}

function resolveProjectFile(repoPath: string): string {
  const safeRel = assertSafeRepoPath(repoPath)
  const root = findProjectRoot()
  return path.resolve(root, safeRel)
}

function runGit(args: string[], timeoutMs = GIT_TIMEOUT_MS): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      args,
      { cwd: findProjectRoot(), timeout: timeoutMs, maxBuffer: 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          const msg = (stderr || err.message || '').trim()
          reject(createStorageError(500, 'GIT_COMMAND_FAILED', `git ${args[0] ?? ''} failed: ${msg}`))
          return
        }
        resolve(stdout.trim())
      }
    )
  })
}

function isNothingToCommit(message: string): boolean {
  return /nothing to commit|no changes added to commit|working tree clean/i.test(message)
}

export function createLocalStorageAdapter(branch = 'main'): AdminStorageAdapter {
  const targetBranch = branch.trim() || 'main'

  return {
    mode: 'local',

    async readFile(repoPath: string): Promise<StorageFileContent | null> {
      const safeRel = assertSafeRepoPath(repoPath)
      const fullPath = resolveProjectFile(safeRel)
      try {
        const content = await readFile(fullPath, 'utf8')
        return { path: safeRel, content, sha: sha1Hex(content) }
      } catch (err) {
        const code = (err as { code?: string })?.code
        if (code === 'ENOENT') return null
        log.error('readFile', 'Failed to read local file', err, { path: safeRel })
        throw createStorageError(500, 'LOCAL_READ_FAILED', `Could not read ${safeRel}.`)
      }
    },

    async listDir(repoDir: string): Promise<StorageFileEntry[]> {
      const safeDir = normalizeRepoDir(repoDir)
      const absDir = path.resolve(findProjectRoot(), safeDir)
      let names: string[] = []
      try {
        names = await readdir(absDir)
      } catch {
        return []
      }
      const entries: StorageFileEntry[] = []
      for (const name of names.sort()) {
        if (name.startsWith('.')) continue
        const full = path.join(absDir, name)
        try {
          const info = await stat(full)
          if (!info.isFile()) continue
          entries.push({ path: `${safeDir}/${name}`, name, type: 'file' })
        } catch {
          continue
        }
      }
      return entries
    },

    async writeDraft(
      repoPath: string,
      content: string,
      options?: WriteDraftOptions
    ): Promise<WriteDraftResult> {
      const safeRel = assertSafeRepoPath(repoPath)
      const fullPath = resolveProjectFile(safeRel)

      if (options?.expectedSha) {
        const current = await this.readFile(safeRel)
        if (current && current.sha && current.sha !== options.expectedSha) {
          throw createStorageError(
            409,
            'SHA_CONFLICT',
            `File ${safeRel} was modified on disk since you opened it. Reload before saving.`
          )
        }
      }

      await atomicWriteFile(fullPath, content)
      return {
        path: safeRel,
        sha: sha1Hex(content),
        savedAt: new Date().toISOString(),
        mode: 'local',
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
      const fullPath = resolveProjectFile(safeRel)
      try {
        await access(fullPath)
      } catch {
        throw createStorageError(404, 'FILE_NOT_FOUND', `No file at ${safeRel}.`)
      }
      if (options?.expectedSha) {
        const current = await this.readFile(safeRel)
        if (current && current.sha && current.sha !== options.expectedSha) {
          throw createStorageError(409, 'SHA_CONFLICT', `File ${safeRel} changed since last read.`)
        }
      }
      const trashSubdir = safeRel.replace(/\//g, '_')
      const trashDir = path.join(findProjectRoot(), '.backups', 'trash')
      await mkdir(trashDir, { recursive: true })
      const trashPath = path.join(trashDir, `${trashSubdir}_${Date.now()}`)
      await rename(fullPath, trashPath)
    },

    async publishBatch(changes: CommitFileChange[], message: string): Promise<CommitResult> {
      if (isPublishingLocal) {
        throw createStorageError(
          409,
          'PUBLISH_LOCKED',
          'A publishing process is already in progress.'
        )
      }
      if (!Array.isArray(changes) || changes.length === 0) {
        throw createStorageError(400, 'NO_CHANGES', 'At least one change is required to publish.')
      }

      isPublishingLocal = true
      try {
        const validated = changes.map((c) => ({
          ...c,
          path: assertSafeRepoPath(c.path),
          action: c.action ?? 'upsert',
        }))

        const committedPaths: string[] = []
        for (const change of validated) {
          if (change.action === 'delete') {
            await this.deleteFile(change.path, { expectedSha: change.baseSha })
            committedPaths.push(change.path)
            continue
          }
          await this.writeDraft(change.path, change.content, { expectedSha: change.baseSha })
          committedPaths.push(change.path)
        }

        // Stage explicitly touched content/data paths plus any local media assets.
        await runGit(['add', '--', ...committedPaths])

        const root = findProjectRoot()
        const mediaDirs = ['public/images/experiences', 'public/images/blog'].filter((rel) =>
          existsSync(path.join(root, rel))
        )
        if (mediaDirs.length > 0) {
          await runGit(['add', '--', ...mediaDirs])
        }

        try {
          await runGit(['commit', '-m', message])
        } catch (err) {
          const msg = err instanceof Error ? err.message : ''
          if (!isNothingToCommit(msg)) {
            throw createStorageError(500, 'GIT_COMMIT_FAILED', msg || 'git commit failed.')
          }
        }

        // Push only when an `origin` remote is configured; log warning if offline
        // on local dev setups where no push target exists.
        let remotes = ''
        try {
          remotes = await runGit(['remote'])
        } catch {
          remotes = ''
        }
        if (remotes.split(/\r?\n/).includes('origin')) {
          try {
            await runGit(['push', 'origin', targetBranch], GIT_TIMEOUT_MS)
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'git push failed.'
            log.error('publishBatch', 'Local git push failed', err, { branch: targetBranch })
            throw createStorageError(502, 'GIT_PUSH_FAILED', msg)
          }
        }

        const shortSha = await runGit(['rev-parse', '--short', 'HEAD'])
        const fullSha = await runGit(['rev-parse', 'HEAD'])

        return {
          commitSha: fullSha,
          shortSha,
          mode: 'local',
          branch: targetBranch,
          publishedAt: new Date().toISOString(),
          filesCommitted: committedPaths,
        }
      } finally {
        isPublishingLocal = false
      }
    },

    async getHealth(): Promise<StorageHealthInfo> {
      let lastCommit: HealthCommitInfo | undefined
      let branchName = targetBranch
      try {
        branchName = (await runGit(['rev-parse', '--abbrev-ref', 'HEAD'])) || targetBranch
        const raw = await runGit(['log', '-1', '--format=%H%n%h%n%s%n%an%n%cI'])
        const [sha = '', shortSha = '', message = '', author = '', date = ''] = raw.split('\n')
        if (sha) {
          lastCommit = { sha, shortSha, message, author, date }
        }
      } catch (err) {
        log.warn('getHealth', 'Git metadata unavailable locally', {
          reason: err instanceof Error ? err.message : String(err),
        })
      }

      return {
        mode: 'local',
        reachable: true,
        branch: branchName,
        lastCommit,
      }
    },
  }
}
