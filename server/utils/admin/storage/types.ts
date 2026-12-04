export type StorageMode = 'local' | 'github'

export interface StorageFileContent {
  path: string
  content: string
  sha?: string
}

export interface StorageFileEntry {
  path: string
  name: string
  sha?: string
  type: 'file'
}

export interface CommitFileChange {
  path: string
  content: string
  action?: 'upsert' | 'delete'
  baseSha?: string
}

export interface WriteDraftOptions {
  commitMessage?: string
  expectedSha?: string
}

export interface WriteDraftResult {
  path: string
  sha?: string
  savedAt: string
  mode: StorageMode
}

export interface CommitResult {
  commitSha: string
  shortSha: string
  commitUrl?: string
  mode: StorageMode
  branch: string
  publishedAt: string
  filesCommitted: string[]
}

export interface HealthCommitInfo {
  sha: string
  shortSha: string
  message: string
  author: string
  date: string
  url?: string
}

export interface StorageHealthInfo {
  mode: StorageMode
  reachable: boolean
  branch: string
  repo?: string
  lastCommit?: HealthCommitInfo
  warning?: string
}

export interface StorageError extends Error {
  statusCode: number
  code: string
}

export function createStorageError(
  statusCode: number,
  code: string,
  message: string
): StorageError {
  const err = new Error(message) as StorageError
  err.statusCode = statusCode
  err.code = code
  return err
}

export interface AdminStorageAdapter {
  readonly mode: StorageMode
  readFile(repoPath: string): Promise<StorageFileContent | null>
  listDir(repoDir: string): Promise<StorageFileEntry[]>
  writeDraft(
    repoPath: string,
    content: string,
    options?: WriteDraftOptions
  ): Promise<WriteDraftResult>
  deleteFile(repoPath: string, options?: WriteDraftOptions): Promise<void>
  publishBatch(changes: CommitFileChange[], message: string): Promise<CommitResult>
  getHealth(): Promise<StorageHealthInfo>
}
