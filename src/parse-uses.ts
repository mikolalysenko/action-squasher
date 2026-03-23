import type { ActionRef } from './types.js'

/**
 * Parse a GitHub Actions `uses:` string into a structured ActionRef.
 *
 * Formats:
 *   owner/repo@ref           → remote action
 *   owner/repo/path@ref      → remote action with sub-path
 *   owner/repo/.github/workflows/file.yml@ref → reusable workflow
 *   ./local/path             → local action
 *   docker://image           → docker action
 *   ${{ expr }}              → dynamic (expression)
 */
export function parseUses(uses: string): ActionRef {
  const trimmed = uses.trim()

  // Local action
  if (trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return { type: 'local', path: trimmed }
  }

  // Docker action
  if (trimmed.startsWith('docker://')) {
    return { type: 'docker', image: trimmed.slice('docker://'.length) }
  }

  // Dynamic expression — contains unresolved ${{ }}
  if (/\$\{\{.*\}\}/.test(trimmed)) {
    return { type: 'dynamic', expression: trimmed }
  }

  // Remote action or reusable workflow: owner/repo[/path]@ref
  const atIdx = trimmed.lastIndexOf('@')
  if (atIdx === -1) {
    // No @ref — treat as local to be safe
    return { type: 'local', path: trimmed }
  }

  const beforeAt = trimmed.slice(0, atIdx)
  const ref = trimmed.slice(atIdx + 1)

  const parts = beforeAt.split('/')
  if (parts.length < 2) {
    // Malformed — treat as local
    return { type: 'local', path: trimmed }
  }

  const owner = parts[0]
  const repo = parts[1]

  // Check for reusable workflow pattern: has .github/workflows/ in path
  if (parts.length > 2) {
    const subPath = parts.slice(2).join('/')

    if (subPath.startsWith('.github/workflows/') && subPath.endsWith('.yml') || subPath.endsWith('.yaml')) {
      // Check more carefully for reusable workflow
      if (subPath.startsWith('.github/workflows/')) {
        return {
          type: 'reusable-workflow',
          owner,
          repo,
          ref,
          workflowPath: subPath,
        }
      }
    }

    return {
      type: 'remote',
      owner,
      repo,
      ref,
      path: subPath,
    }
  }

  return {
    type: 'remote',
    owner,
    repo,
    ref,
    path: null,
  }
}

/** Format an ActionRef back into a uses: string */
export function formatUses(ref: ActionRef): string {
  switch (ref.type) {
    case 'local':
      return ref.path
    case 'docker':
      return `docker://${ref.image}`
    case 'dynamic':
      return ref.expression
    case 'remote': {
      const base = `${ref.owner}/${ref.repo}`
      const withPath = ref.path ? `${base}/${ref.path}` : base
      return `${withPath}@${ref.ref}`
    }
    case 'reusable-workflow':
      return `${ref.owner}/${ref.repo}/${ref.workflowPath}@${ref.ref}`
  }
}
