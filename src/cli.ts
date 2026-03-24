import { Command } from 'commander'
import { resolve } from 'node:path'
import type { FlatActionOptions } from './types.js'
import { DEFAULT_EXCLUDE } from './types.js'
import { flatAction } from './index.js'
import { setLogLevel } from './logger.js'

export function createCli(): Command {
  const program = new Command()

  program
    .name('flat-action')
    .description('Vendor GitHub Actions dependencies locally and flatten workflows')
    .version('0.1.0')
    .argument('[repo-path]', 'Path to the repository', '.')
    .option('--dry-run', 'Show what would change without writing', false)
    .option('-v, --verbose', 'Debug logging', false)
    .option('--max-depth <n>', 'Max recursion depth', '10')
    .option('--clean', 'Restore originals, remove vendored actions', false)
    .option('--exclude <actions...>', 'Actions to exclude from vendoring (owner/repo)', DEFAULT_EXCLUDE)
    .option('--no-default-excludes', 'Do not exclude actions/checkout by default')
    .action(async (repoPath: string, opts: { dryRun: boolean; verbose: boolean; maxDepth: string; clean: boolean; exclude: string[]; defaultExcludes: boolean }) => {
      if (opts.verbose) {
        setLogLevel('debug')
      }

      // Merge user-provided excludes with defaults
      let exclude = opts.exclude ?? []
      if (opts.defaultExcludes !== false) {
        exclude = [...new Set([...DEFAULT_EXCLUDE, ...exclude])]
      }

      const options: FlatActionOptions = {
        repoPath: resolve(repoPath),
        dryRun: opts.dryRun,
        verbose: opts.verbose,
        maxDepth: parseInt(opts.maxDepth, 10),
        clean: opts.clean,
        githubToken: process.env.GITHUB_TOKEN ?? null,
        exclude,
      }

      await flatAction(options)
    })

  return program
}
