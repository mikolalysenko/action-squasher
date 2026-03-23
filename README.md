# action-squasher

Vendor all external GitHub Actions dependencies into your repository and rewrite workflows to use local paths.

GitHub Actions workflows pull dependencies from external repositories at runtime (`uses: actions/checkout@v4`). This means your CI pipeline has implicit, unaudited dependencies that can change out from under you. **action-squasher** downloads every external action into your repo, rewrites `uses:` references to point at the local copies, and moves the original workflows to a `dynamic/` subfolder so you can diff exactly what changed.

## How it works

1. **Discovers** all `.github/workflows/*.yml` files in your repo
2. **Parses** every `uses:` reference (remote actions, reusable workflows, sub-path actions)
3. **Resolves** the full dependency tree via BFS — composite actions can reference other actions, so action-squasher walks the tree recursively up to a configurable depth
4. **Downloads** each action's source via the GitHub tarball API to `.github/actions/{owner}/{repo}/{ref}/`
5. **Rewrites** all `uses:` values in-place using comment-preserving YAML AST manipulation — `uses: actions/checkout@v4` becomes `uses: ./.github/actions/actions/checkout/v4`
6. **Moves** original workflows to `.github/workflows/dynamic/` and writes the flattened versions in their place
7. **Generates** a manifest at `.github/actions/.flat-action-manifest.json` listing everything that was vendored

### What gets rewritten

| Original | Rewritten to |
|----------|-------------|
| `owner/repo@ref` | `./.github/actions/owner/repo/ref` |
| `owner/repo/path@ref` | `./.github/actions/owner/repo/ref/path` |
| Nested `uses:` in composite actions | Same local path scheme |

### What gets skipped

- `./local` paths (already local)
- `docker://` actions (logged as warning)
- `${{ expr }}` dynamic expressions (logged as warning)

## Usage

```
npx action-squasher [repo-path]
```

### Options

```
--dry-run        Show what would change without writing any files
-v, --verbose    Debug logging
--max-depth <n>  Max dependency recursion depth (default: 10)
--clean          Restore original workflows and remove all vendored actions
```

### Authentication

Set `GITHUB_TOKEN` to authenticate with the GitHub API. Required for private repos, recommended to avoid rate limits.

```bash
GITHUB_TOKEN=ghp_... npx action-squasher ./my-repo
```

### Reverting

```bash
npx action-squasher ./my-repo --clean
```

This restores the original workflows from `dynamic/`, deletes `.github/actions/`, and removes vendored reusable workflows.

## Example

Given a workflow like:

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
```

After running `action-squasher`:

```
.github/
├── actions/
│   ├── actions/
│   │   ├── checkout/v4/        # Full source of actions/checkout
│   │   └── setup-node/v4/     # Full source of actions/setup-node
│   └── .flat-action-manifest.json
└── workflows/
    ├── ci.yml                  # Rewritten: uses: ./.github/actions/actions/checkout/v4
    └── dynamic/
        └── ci.yml              # Original: uses: actions/checkout@v4
```

## Developing

```bash
npm install
npm test          # Run tests
npm run typecheck # Type-check
npm run build     # Build with tsup
```

Run directly without building:

```bash
npx tsx bin/flat-action.ts ./path/to/repo
```

## License

MIT
