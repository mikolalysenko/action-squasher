import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { parseDocument } from 'yaml'
import type { WorkflowFile } from './types.js'
import { findUsesNodes } from './yaml-utils.js'
import { parseUses } from './parse-uses.js'
import * as log from './logger.js'

/**
 * Discover and parse all workflow files in .github/workflows/.
 */
export async function readWorkflows(repoPath: string): Promise<WorkflowFile[]> {
  const workflowDir = join(repoPath, '.github', 'workflows')

  let entries: string[]
  try {
    entries = await readdir(workflowDir)
  } catch {
    log.warn(`No .github/workflows/ directory found at ${repoPath}`)
    return []
  }

  const ymlFiles = entries.filter(
    (f) => (f.endsWith('.yml') || f.endsWith('.yaml')) && !f.startsWith('.')
  )

  const workflows: WorkflowFile[] = []

  for (const filename of ymlFiles) {
    const absolutePath = join(workflowDir, filename)
    const relativePath = relative(repoPath, absolutePath)

    try {
      const content = await readFile(absolutePath, 'utf-8')
      const document = parseDocument(content)

      const usesNodes = findUsesNodes(document)
      const refs = usesNodes.map((loc) => parseUses(String(loc.node.value)))

      workflows.push({
        relativePath,
        absolutePath,
        document,
        refs,
      })

      log.debug(`Parsed workflow: ${relativePath} (${refs.length} uses: references)`)
    } catch (err) {
      log.warn(`Failed to parse ${relativePath}: ${err}`)
    }
  }

  log.info(`Found ${workflows.length} workflow file(s)`)
  return workflows
}
