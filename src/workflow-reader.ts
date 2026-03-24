import { readdir, readFile, access } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { parseDocument } from 'yaml'
import type { WorkflowFile } from './types.js'
import { findUsesNodes } from './yaml-utils.js'
import { parseUses } from './parse-uses.js'
import * as log from './logger.js'

/**
 * Discover and parse all workflow files in .github/workflows/.
 * If a `dynamic/` subdirectory exists (from a previous flat-action run),
 * reads the originals from there instead of the rewritten copies.
 */
export async function readWorkflows(repoPath: string): Promise<WorkflowFile[]> {
  const workflowDir = join(repoPath, '.github', 'workflows')
  const dynamicDir = join(workflowDir, 'dynamic')

  // If dynamic/ exists, originals live there (previous flat-action run)
  let sourceDir = workflowDir
  try {
    await access(dynamicDir)
    sourceDir = dynamicDir
    log.info('Found .github/workflows/dynamic/ — reading originals from there')
  } catch {
    // No dynamic dir — first run, read from workflows/ directly
  }

  let entries: string[]
  try {
    entries = await readdir(sourceDir)
  } catch {
    log.warn(`No .github/workflows/ directory found at ${repoPath}`)
    return []
  }

  const ymlFiles = entries.filter(
    (f) => (f.endsWith('.yml') || f.endsWith('.yaml')) && !f.startsWith('.')
  )

  const workflows: WorkflowFile[] = []

  for (const filename of ymlFiles) {
    // Read from sourceDir (may be dynamic/), but record the output path in workflows/
    const sourcePath = join(sourceDir, filename)
    const absolutePath = join(workflowDir, filename)
    const relativePath = relative(repoPath, absolutePath)

    try {
      const content = await readFile(sourcePath, 'utf-8')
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
