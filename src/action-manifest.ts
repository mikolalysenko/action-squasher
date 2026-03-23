import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseDocument } from 'yaml'
import { isMap, isScalar, isSeq, Pair } from 'yaml'
import type { ActionManifest, ActionRef, ActionType } from './types.js'
import { parseUses } from './parse-uses.js'
import { findUsesNodes } from './yaml-utils.js'
import * as log from './logger.js'

/**
 * Try to read and parse action.yml or action.yaml from a directory.
 * Returns null if neither file exists.
 */
export async function readActionManifest(actionDir: string): Promise<ActionManifest | null> {
  let content: string | null = null
  for (const filename of ['action.yml', 'action.yaml']) {
    try {
      content = await readFile(join(actionDir, filename), 'utf-8')
      break
    } catch {
      // Try next
    }
  }

  if (content === null) {
    return null
  }

  return parseActionManifest(content)
}

/**
 * Parse action.yml content into an ActionManifest.
 */
export function parseActionManifest(content: string): ActionManifest {
  const doc = parseDocument(content)
  const root = doc.contents

  let actionType: ActionType = 'unknown'
  const nestedRefs: ActionRef[] = []

  if (isMap(root)) {
    for (const pair of root.items) {
      if (!(pair instanceof Pair)) continue
      const key = isScalar(pair.key) ? String(pair.key.value) : null

      if (key === 'runs') {
        const runs = pair.value
        if (isMap(runs)) {
          for (const runPair of runs.items) {
            if (!(runPair instanceof Pair)) continue
            const runKey = isScalar(runPair.key) ? String(runPair.key.value) : null

            if (runKey === 'using' && isScalar(runPair.value)) {
              const using = String(runPair.value.value)
              if (using === 'composite') {
                actionType = 'composite'
              } else if (using.startsWith('node')) {
                actionType = 'node'
              } else if (using === 'docker') {
                actionType = 'docker'
              }
            }
          }
        }
      }
    }
  }

  // For composite actions, extract nested uses: references
  if (actionType === 'composite') {
    const usesNodes = findUsesNodes(doc)
    for (const loc of usesNodes) {
      const value = String(loc.node.value)
      nestedRefs.push(parseUses(value))
    }
  }

  return {
    type: actionType,
    nestedRefs,
    document: doc,
  }
}
