import type { Document } from 'yaml'
import type { RemoteActionRef, ReusableWorkflowRef } from './types.js'
import { vendoredActionPath, vendoredWorkflowPath } from './types.js'
import { findUsesNodes } from './yaml-utils.js'
import { parseUses, formatUses } from './parse-uses.js'
import type { ResolvedAction } from './resolver.js'
import { actionRefKey } from './types.js'
import * as log from './logger.js'

/**
 * Rewrite all `uses:` references in a YAML document to use local vendored paths.
 * Mutates the document AST in place.
 * Returns the number of references rewritten.
 */
export function rewriteUses(
  doc: Document,
  resolved: Map<string, ResolvedAction>,
): number {
  const usesNodes = findUsesNodes(doc)
  let count = 0

  for (const loc of usesNodes) {
    const original = String(loc.node.value)
    const ref = parseUses(original)

    if (ref.type === 'remote') {
      const key = actionRefKey(ref)
      const action = resolved.get(key)
      if (action) {
        const localPath = `./${vendoredActionPath(ref)}`
        loc.node.value = localPath
        count++
        log.debug(`  Rewrite: ${original} → ${localPath}`)
      }
    } else if (ref.type === 'reusable-workflow') {
      const key = actionRefKey(ref)
      const action = resolved.get(key)
      if (action) {
        const localPath = `./${vendoredWorkflowPath(ref)}`
        loc.node.value = localPath
        count++
        log.debug(`  Rewrite: ${original} → ${localPath}`)
      }
    }
    // local, docker, dynamic refs are left untouched
  }

  return count
}

/**
 * Rewrite uses: references in a vendored composite action's action.yml.
 * Handles both remote refs (→ vendored path) and local refs (→ adjusted relative path).
 */
export function rewriteCompositeUses(
  doc: Document,
  compositeRef: RemoteActionRef,
  resolved: Map<string, ResolvedAction>,
): number {
  const usesNodes = findUsesNodes(doc)
  let count = 0

  for (const loc of usesNodes) {
    const original = String(loc.node.value)
    const ref = parseUses(original)

    if (ref.type === 'remote') {
      const key = actionRefKey(ref)
      const action = resolved.get(key)
      if (action) {
        const localPath = `./${vendoredActionPath(ref)}`
        loc.node.value = localPath
        count++
      }
    } else if (ref.type === 'reusable-workflow') {
      const key = actionRefKey(ref)
      const action = resolved.get(key)
      if (action) {
        const localPath = `./${vendoredWorkflowPath(ref)}`
        loc.node.value = localPath
        count++
      }
    }
    // Local ./relative refs within composites stay as-is since
    // the whole repo directory is vendored
  }

  return count
}
