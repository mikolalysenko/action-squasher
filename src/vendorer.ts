import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createGunzip } from 'node:zlib'
import { extract as tarExtract } from 'tar'
import type { RemoteActionRef, ReusableWorkflowRef } from './types.js'
import { vendoredRepoRoot } from './types.js'
import * as log from './logger.js'

/**
 * Download and extract a GitHub action's source code.
 * Uses the GitHub tarball API: https://github.com/{owner}/{repo}/archive/{ref}.tar.gz
 */
export async function vendorAction(
  ref: RemoteActionRef | ReusableWorkflowRef,
  repoPath: string,
  githubToken: string | null,
): Promise<void> {
  const destRoot = join(repoPath, vendoredRepoRoot(ref))

  // Clean existing vendored copy
  await rm(destRoot, { recursive: true, force: true })
  await mkdir(destRoot, { recursive: true })

  const url = `https://github.com/${ref.owner}/${ref.repo}/archive/${ref.ref}.tar.gz`
  log.info(`Downloading ${ref.owner}/${ref.repo}@${ref.ref}`)
  log.debug(`  URL: ${url}`)
  log.debug(`  Dest: ${destRoot}`)

  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'flat-action',
  }
  if (githubToken) {
    headers['Authorization'] = `Bearer ${githubToken}`
  }

  const response = await fetchWithRetry(url, { headers })
  if (!response.ok) {
    throw new Error(
      `Failed to download ${ref.owner}/${ref.repo}@${ref.ref}: ${response.status} ${response.statusText}`
    )
  }

  if (!response.body) {
    throw new Error(`Empty response body for ${ref.owner}/${ref.repo}@${ref.ref}`)
  }

  // GitHub tarballs contain a single top-level directory named {repo}-{ref}/
  // We strip that prefix and extract directly to destRoot
  await mkdir(destRoot, { recursive: true })

  const nodeStream = Readable.fromWeb(response.body as import('stream/web').ReadableStream)

  await pipeline(
    nodeStream,
    createGunzip(),
    tarExtract({
      cwd: destRoot,
      strip: 1, // Remove the top-level {repo}-{ref}/ directory
    }),
  )

  // Clean up .git artifacts if any
  await rm(join(destRoot, '.git'), { recursive: true, force: true })

  log.info(`  Vendored to ${vendoredRepoRoot(ref)}`)
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  retries: number = 3,
): Promise<Response> {
  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await fetch(url, init)

    if (response.status === 429 || (response.status >= 500 && response.status < 600)) {
      const retryAfter = response.headers.get('retry-after')
      const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 1000 * (attempt + 1)
      log.warn(`Rate limited or server error (${response.status}), retrying in ${waitMs}ms...`)
      await new Promise((resolve) => setTimeout(resolve, waitMs))
      continue
    }

    return response
  }

  return fetch(url, init)
}
