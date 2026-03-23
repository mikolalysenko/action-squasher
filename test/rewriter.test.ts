import { describe, it, expect } from 'vitest'
import { parseDocument } from 'yaml'
import { rewriteUses } from '../src/rewriter.js'
import type { ResolvedAction } from '../src/resolver.js'
import type { RemoteActionRef } from '../src/types.js'

function makeResolved(refs: RemoteActionRef[]): Map<string, ResolvedAction> {
  const map = new Map<string, ResolvedAction>()
  for (const ref of refs) {
    const key = ref.path
      ? `${ref.owner}/${ref.repo}@${ref.ref}/${ref.path}`
      : `${ref.owner}/${ref.repo}@${ref.ref}`
    map.set(key, {
      ref,
      manifest: null,
      vendoredPath: `.github/actions/${ref.owner}/${ref.repo}/${ref.ref}`,
    })
  }
  return map
}

describe('rewriteUses', () => {
  it('rewrites remote uses: to local paths', () => {
    const yaml = `
name: CI
on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm test
`
    const doc = parseDocument(yaml)
    const resolved = makeResolved([
      { type: 'remote', owner: 'actions', repo: 'checkout', ref: 'v4', path: null },
      { type: 'remote', owner: 'actions', repo: 'setup-node', ref: 'v4', path: null },
    ])

    const count = rewriteUses(doc, resolved)

    expect(count).toBe(2)
    const output = doc.toString()
    expect(output).toContain('uses: ./.github/actions/actions/checkout/v4')
    expect(output).toContain('uses: ./.github/actions/actions/setup-node/v4')
  })

  it('rewrites sub-path actions', () => {
    const yaml = `
name: CI
on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/cache/restore@v4
`
    const doc = parseDocument(yaml)
    const resolved = makeResolved([
      { type: 'remote', owner: 'actions', repo: 'cache', ref: 'v4', path: 'restore' },
    ])

    const count = rewriteUses(doc, resolved)

    expect(count).toBe(1)
    expect(doc.toString()).toContain('uses: ./.github/actions/actions/cache/v4/restore')
  })

  it('leaves local and docker uses: untouched', () => {
    const yaml = `
name: CI
on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: ./local-action
      - uses: docker://alpine:3.18
      - uses: actions/checkout@v4
`
    const doc = parseDocument(yaml)
    const resolved = makeResolved([
      { type: 'remote', owner: 'actions', repo: 'checkout', ref: 'v4', path: null },
    ])

    const count = rewriteUses(doc, resolved)

    expect(count).toBe(1)
    const output = doc.toString()
    expect(output).toContain('uses: ./local-action')
    expect(output).toContain('uses: docker://alpine:3.18')
    expect(output).toContain('uses: ./.github/actions/actions/checkout/v4')
  })

  it('preserves comments and formatting', () => {
    const yaml = `
name: CI
on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      # Checkout the code
      - uses: actions/checkout@v4
      - run: npm test
`
    const doc = parseDocument(yaml)
    const resolved = makeResolved([
      { type: 'remote', owner: 'actions', repo: 'checkout', ref: 'v4', path: null },
    ])

    rewriteUses(doc, resolved)

    const output = doc.toString()
    expect(output).toContain('# Checkout the code')
    expect(output).toContain('uses: ./.github/actions/actions/checkout/v4')
  })

  it('handles unresolved remote refs gracefully', () => {
    const yaml = `
name: CI
on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: unknown/action@v1
`
    const doc = parseDocument(yaml)
    const resolved = makeResolved([])

    const count = rewriteUses(doc, resolved)

    expect(count).toBe(0)
    expect(doc.toString()).toContain('uses: unknown/action@v1')
  })
})
