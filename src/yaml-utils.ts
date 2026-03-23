import { Document, isMap, isSeq, isScalar, Pair, Scalar, YAMLMap } from 'yaml'

export interface UsesLocation {
  /** The Scalar node containing the uses: value */
  node: Scalar
  /** Path to this node in the YAML tree (for debugging) */
  path: string
}

/**
 * Find all `uses:` scalar values in a workflow YAML document.
 * Returns the AST nodes so they can be mutated in-place.
 */
export function findUsesNodes(doc: Document): UsesLocation[] {
  const results: UsesLocation[] = []
  walkForUses(doc.contents, '', results)
  return results
}

function walkForUses(node: unknown, path: string, results: UsesLocation[]): void {
  if (isMap(node)) {
    for (const pair of node.items) {
      if (!(pair instanceof Pair)) continue
      const key = isScalar(pair.key) ? String(pair.key.value) : null

      if (key === 'uses' && isScalar(pair.value)) {
        results.push({
          node: pair.value as Scalar,
          path: `${path}.uses`,
        })
      } else {
        walkForUses(pair.value, `${path}.${key ?? '?'}`, results)
      }
    }
  } else if (isSeq(node)) {
    for (let i = 0; i < node.items.length; i++) {
      walkForUses(node.items[i], `${path}[${i}]`, results)
    }
  }
}

/**
 * Set a comment at the top of a YAML document.
 */
export function setDocumentHeaderComment(doc: Document, comment: string): void {
  doc.commentBefore = comment
}
