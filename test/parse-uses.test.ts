import { describe, it, expect } from 'vitest'
import { parseUses, formatUses } from '../src/parse-uses.js'

describe('parseUses', () => {
  it('parses simple remote action', () => {
    const ref = parseUses('actions/checkout@v4')
    expect(ref).toEqual({
      type: 'remote',
      owner: 'actions',
      repo: 'checkout',
      ref: 'v4',
      path: null,
    })
  })

  it('parses remote action with sub-path', () => {
    const ref = parseUses('actions/cache/restore@v4')
    expect(ref).toEqual({
      type: 'remote',
      owner: 'actions',
      repo: 'cache',
      ref: 'v4',
      path: 'restore',
    })
  })

  it('parses remote action with SHA ref', () => {
    const ref = parseUses('actions/checkout@a5ac7e51b41094c92402da3b24376905380afc29')
    expect(ref).toEqual({
      type: 'remote',
      owner: 'actions',
      repo: 'checkout',
      ref: 'a5ac7e51b41094c92402da3b24376905380afc29',
      path: null,
    })
  })

  it('parses reusable workflow', () => {
    const ref = parseUses('my-org/shared/.github/workflows/deploy.yml@main')
    expect(ref).toEqual({
      type: 'reusable-workflow',
      owner: 'my-org',
      repo: 'shared',
      ref: 'main',
      workflowPath: '.github/workflows/deploy.yml',
    })
  })

  it('parses local action', () => {
    const ref = parseUses('./my-action')
    expect(ref).toEqual({
      type: 'local',
      path: './my-action',
    })
  })

  it('parses relative parent local action', () => {
    const ref = parseUses('../other-action')
    expect(ref).toEqual({
      type: 'local',
      path: '../other-action',
    })
  })

  it('parses docker action', () => {
    const ref = parseUses('docker://alpine:3.18')
    expect(ref).toEqual({
      type: 'docker',
      image: 'alpine:3.18',
    })
  })

  it('parses dynamic expression', () => {
    const ref = parseUses('${{ matrix.action }}')
    expect(ref).toEqual({
      type: 'dynamic',
      expression: '${{ matrix.action }}',
    })
  })

  it('handles whitespace', () => {
    const ref = parseUses('  actions/checkout@v4  ')
    expect(ref).toEqual({
      type: 'remote',
      owner: 'actions',
      repo: 'checkout',
      ref: 'v4',
      path: null,
    })
  })

  it('parses deep sub-path', () => {
    const ref = parseUses('owner/repo/path/to/action@v1')
    expect(ref).toEqual({
      type: 'remote',
      owner: 'owner',
      repo: 'repo',
      ref: 'v1',
      path: 'path/to/action',
    })
  })
})

describe('formatUses', () => {
  it('formats remote action', () => {
    expect(formatUses({ type: 'remote', owner: 'actions', repo: 'checkout', ref: 'v4', path: null }))
      .toBe('actions/checkout@v4')
  })

  it('formats remote action with path', () => {
    expect(formatUses({ type: 'remote', owner: 'actions', repo: 'cache', ref: 'v4', path: 'restore' }))
      .toBe('actions/cache/restore@v4')
  })

  it('formats local action', () => {
    expect(formatUses({ type: 'local', path: './my-action' })).toBe('./my-action')
  })

  it('formats docker action', () => {
    expect(formatUses({ type: 'docker', image: 'alpine:3.18' })).toBe('docker://alpine:3.18')
  })

  it('formats dynamic expression', () => {
    expect(formatUses({ type: 'dynamic', expression: '${{ matrix.action }}' })).toBe('${{ matrix.action }}')
  })

  it('formats reusable workflow', () => {
    expect(formatUses({
      type: 'reusable-workflow',
      owner: 'my-org',
      repo: 'shared',
      ref: 'main',
      workflowPath: '.github/workflows/deploy.yml',
    })).toBe('my-org/shared/.github/workflows/deploy.yml@main')
  })

  it('roundtrips remote action', () => {
    const original = 'actions/checkout@v4'
    expect(formatUses(parseUses(original))).toBe(original)
  })

  it('roundtrips remote action with path', () => {
    const original = 'actions/cache/restore@v4'
    expect(formatUses(parseUses(original))).toBe(original)
  })
})
