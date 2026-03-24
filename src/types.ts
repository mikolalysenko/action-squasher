import type { Document } from 'yaml'

/** A parsed `uses:` reference */
export type ActionRef =
  | RemoteActionRef
  | LocalActionRef
  | DockerActionRef
  | DynamicActionRef
  | ReusableWorkflowRef

export interface RemoteActionRef {
  type: 'remote'
  owner: string
  repo: string
  ref: string
  /** Sub-path within the repo (e.g. `actions/cache/restore` → path = `restore`) */
  path: string | null
}

export interface ReusableWorkflowRef {
  type: 'reusable-workflow'
  owner: string
  repo: string
  ref: string
  /** Path to the workflow file within the repo */
  workflowPath: string
}

export interface LocalActionRef {
  type: 'local'
  path: string
}

export interface DockerActionRef {
  type: 'docker'
  image: string
}

export interface DynamicActionRef {
  type: 'dynamic'
  expression: string
}

/** Unique key for deduplicating remote actions */
export function actionRefKey(ref: RemoteActionRef | ReusableWorkflowRef): string {
  if (ref.type === 'remote') {
    const base = `${ref.owner}/${ref.repo}@${ref.ref}`
    return ref.path ? `${base}/${ref.path}` : base
  }
  return `${ref.owner}/${ref.repo}/${ref.workflowPath}@${ref.ref}`
}

/** Where a vendored action lives on disk */
export function vendoredActionPath(ref: RemoteActionRef): string {
  const base = `.github/actions/${ref.owner}/${ref.repo}/${ref.ref}`
  return ref.path ? `${base}/${ref.path}` : base
}

/** Where a vendored reusable workflow lives on disk */
export function vendoredWorkflowPath(ref: ReusableWorkflowRef): string {
  return `.github/workflows/vendored/${ref.owner}/${ref.repo}/${ref.ref}/${ref.workflowPath}`
}

/** The download root for a remote action (without sub-path) */
export function vendoredRepoRoot(ref: RemoteActionRef | ReusableWorkflowRef): string {
  if (ref.type === 'remote') {
    return `.github/actions/${ref.owner}/${ref.repo}/${ref.ref}`
  }
  return `.github/workflows/vendored/${ref.owner}/${ref.repo}/${ref.ref}`
}

export type ActionType = 'composite' | 'node' | 'docker' | 'unknown'

export interface ActionManifest {
  type: ActionType
  /** For composite actions, the nested uses: references */
  nestedRefs: ActionRef[]
  /** Raw parsed YAML document (for rewriting) */
  document: Document | null
}

export interface WorkflowFile {
  /** Relative path from repo root (e.g. `.github/workflows/ci.yml`) */
  relativePath: string
  /** Absolute path on disk */
  absolutePath: string
  /** Parsed YAML document (AST) */
  document: Document
  /** All uses: references found in this workflow */
  refs: ActionRef[]
}

export interface VendorManifestEntry {
  owner: string
  repo: string
  ref: string
  path: string | null
  resolvedSha: string | null
  vendoredTo: string
  actionType: ActionType
}

export interface VendorManifest {
  version: 1
  generatedAt: string
  entries: VendorManifestEntry[]
}

export interface FlatActionOptions {
  repoPath: string
  dryRun: boolean
  verbose: boolean
  maxDepth: number
  clean: boolean
  githubToken: string | null
  /** Actions to exclude from vendoring (e.g. `['actions/checkout']`).
   *  Matched as `owner/repo` prefix.  Defaults to `['actions/checkout']`. */
  exclude: string[]
}

/** Default actions that must not be vendored (bootstrap actions). */
export const DEFAULT_EXCLUDE = ['actions/checkout']
