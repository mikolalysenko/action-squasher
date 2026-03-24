import { join } from 'node:path'
import type {
  ActionRef,
  RemoteActionRef,
  ReusableWorkflowRef,
  ActionManifest,
  WorkflowFile,
  ActionType,
  VendorManifestEntry,
} from './types.js'
import { actionRefKey, vendoredRepoRoot, vendoredActionPath } from './types.js'
import { readActionManifest } from './action-manifest.js'
import { vendorAction } from './vendorer.js'
import { parseUses } from './parse-uses.js'
import * as log from './logger.js'

export interface ResolvedAction {
  ref: RemoteActionRef | ReusableWorkflowRef
  manifest: ActionManifest | null
  vendoredPath: string
}

/**
 * BFS-resolve all transitive action dependencies.
 *
 * Starting from the uses: refs in workflows, downloads each action,
 * reads its action.yml, and if composite, adds nested refs to the queue.
 */
/** Check whether a ref matches any of the exclude patterns (owner/repo prefix). */
function isExcluded(ref: RemoteActionRef | ReusableWorkflowRef, exclude: string[]): boolean {
  const ownerRepo = `${ref.owner}/${ref.repo}`
  return exclude.some((pattern) => ownerRepo === pattern || ownerRepo.startsWith(pattern + '/'))
}

export async function resolveDependencies(
  workflows: WorkflowFile[],
  repoPath: string,
  githubToken: string | null,
  maxDepth: number,
  dryRun: boolean,
  exclude: string[] = [],
): Promise<Map<string, ResolvedAction>> {
  const resolved = new Map<string, ResolvedAction>()
  const visited = new Set<string>()

  // Collect initial remote refs from all workflows
  const excludedSet = new Set<string>()
  let queue: (RemoteActionRef | ReusableWorkflowRef)[] = []
  for (const wf of workflows) {
    for (const ref of wf.refs) {
      if (ref.type === 'remote' || ref.type === 'reusable-workflow') {
        if (isExcluded(ref, exclude)) {
          const ownerRepo = `${ref.owner}/${ref.repo}`
          if (!excludedSet.has(ownerRepo)) {
            excludedSet.add(ownerRepo)
            log.info(`Excluding ${ownerRepo} (matches exclude list)`)
          }
          continue
        }
        const key = actionRefKey(ref)
        if (!visited.has(key)) {
          visited.add(key)
          queue.push(ref)
        }
      } else if (ref.type === 'docker') {
        log.warn(`Docker action skipped: docker://${ref.image}`)
      } else if (ref.type === 'dynamic') {
        log.warn(`Dynamic uses: expression skipped: ${ref.expression}`)
      }
    }
  }

  let depth = 0
  while (queue.length > 0 && depth < maxDepth) {
    log.info(`Resolving depth ${depth}: ${queue.length} action(s)`)
    const nextQueue: (RemoteActionRef | ReusableWorkflowRef)[] = []

    for (const ref of queue) {
      const key = actionRefKey(ref)

      if (dryRun) {
        log.info(`  [dry-run] Would vendor: ${key}`)
        resolved.set(key, {
          ref,
          manifest: null,
          vendoredPath: vendoredRepoRoot(ref),
        })
        continue
      }

      try {
        await vendorAction(ref, repoPath, githubToken)

        // Read the action manifest from vendored location
        let manifestDir: string
        if (ref.type === 'remote') {
          manifestDir = join(repoPath, vendoredActionPath(ref))
        } else {
          // For reusable workflows, the manifest is at the repo root
          manifestDir = join(repoPath, vendoredRepoRoot(ref))
        }

        const manifest = await readActionManifest(manifestDir)

        resolved.set(key, {
          ref,
          manifest,
          vendoredPath: vendoredRepoRoot(ref),
        })

        // If composite, queue nested remote refs
        if (manifest?.type === 'composite') {
          for (const nestedRef of manifest.nestedRefs) {
            if (nestedRef.type === 'remote' || nestedRef.type === 'reusable-workflow') {
              if (isExcluded(nestedRef, exclude)) continue
              const nestedKey = actionRefKey(nestedRef)
              if (!visited.has(nestedKey)) {
                visited.add(nestedKey)
                nextQueue.push(nestedRef)
              }
            }
            // Local refs within composite actions: these reference paths relative
            // to the vendored action dir, so they're already included in the download
          }
        }
      } catch (err) {
        log.error(`Failed to resolve ${key}: ${err}`)
      }
    }

    queue = nextQueue
    depth++
  }

  if (queue.length > 0) {
    log.warn(`Max depth ${maxDepth} reached with ${queue.length} unresolved action(s)`)
  }

  log.info(`Resolved ${resolved.size} unique action(s)`)
  return resolved
}
