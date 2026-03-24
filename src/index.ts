import type { FlatActionOptions } from './types.js'
import { readWorkflows } from './workflow-reader.js'
import { resolveDependencies } from './resolver.js'
import { rewriteUses, rewriteCompositeUses } from './rewriter.js'
import { writeWorkflows, cleanVendored } from './workflow-writer.js'
import type { RemoteActionRef } from './types.js'
import * as log from './logger.js'

export { parseUses, formatUses } from './parse-uses.js'
export { findUsesNodes } from './yaml-utils.js'
export { readWorkflows } from './workflow-reader.js'
export type { FlatActionOptions, ActionRef, RemoteActionRef, ReusableWorkflowRef } from './types.js'
export { DEFAULT_EXCLUDE } from './types.js'

/**
 * Main entry point for flat-action.
 */
export async function flatAction(options: FlatActionOptions): Promise<void> {
  const { repoPath, dryRun, maxDepth, clean, githubToken, exclude } = options

  if (clean) {
    log.info('Cleaning vendored actions and restoring originals...')
    await cleanVendored(repoPath, dryRun)
    return
  }

  // Step 1: Read workflows
  log.info(`Reading workflows from ${repoPath}`)
  const workflows = await readWorkflows(repoPath)
  if (workflows.length === 0) {
    log.warn('No workflow files found. Nothing to do.')
    return
  }

  // Step 2 & 3: Resolve dependency tree (BFS) — also vendors each action
  const resolved = await resolveDependencies(workflows, repoPath, githubToken, maxDepth, dryRun, exclude)
  if (resolved.size === 0) {
    log.info('No remote actions found. Nothing to vendor.')
    return
  }

  // Step 4: Rewrite uses: in workflow documents
  for (const wf of workflows) {
    const count = rewriteUses(wf.document, resolved)
    log.info(`Rewrote ${count} reference(s) in ${wf.relativePath}`)
  }

  // Step 5: Rewrite uses: in vendored composite actions
  for (const [, action] of resolved) {
    if (action.manifest?.type === 'composite' && action.manifest.document) {
      const ref = action.ref
      if (ref.type === 'remote') {
        const count = rewriteCompositeUses(action.manifest.document, ref, resolved)
        if (count > 0) {
          log.info(`Rewrote ${count} nested reference(s) in ${action.vendoredPath}`)

          if (!dryRun) {
            // Write back the modified composite action.yml
            const { writeFile } = await import('node:fs/promises')
            const { join } = await import('node:path')
            const { vendoredActionPath } = await import('./types.js')
            const actionDir = join(repoPath, vendoredActionPath(ref))

            // Determine which filename exists
            const { readdir } = await import('node:fs/promises')
            const files = await readdir(actionDir)
            const manifestFile = files.find((f) => f === 'action.yml' || f === 'action.yaml') ?? 'action.yml'

            await writeFile(
              join(actionDir, manifestFile),
              action.manifest.document.toString(),
              'utf-8',
            )
          }
        }
      }
    }
  }

  // Step 6: Write output
  await writeWorkflows(workflows, resolved, repoPath, dryRun)

  if (dryRun) {
    log.info('Dry run complete. No files were modified.')
  } else {
    log.info('Done! Workflows flattened successfully.')
  }
}
