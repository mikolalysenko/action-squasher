import { describe, it, expect } from 'vitest'
import { actionRefKey, vendoredActionPath, vendoredWorkflowPath } from '../src/types.js'
import type { RemoteActionRef, ReusableWorkflowRef } from '../src/types.js'

describe('actionRefKey', () => {
  it('generates key for simple remote ref', () => {
    const ref: RemoteActionRef = {
      type: 'remote',
      owner: 'actions',
      repo: 'checkout',
      ref: 'v4',
      path: null,
    }
    expect(actionRefKey(ref)).toBe('actions/checkout@v4')
  })

  it('generates key for remote ref with path', () => {
    const ref: RemoteActionRef = {
      type: 'remote',
      owner: 'actions',
      repo: 'cache',
      ref: 'v4',
      path: 'restore',
    }
    expect(actionRefKey(ref)).toBe('actions/cache@v4/restore')
  })

  it('generates key for reusable workflow', () => {
    const ref: ReusableWorkflowRef = {
      type: 'reusable-workflow',
      owner: 'my-org',
      repo: 'shared',
      ref: 'main',
      workflowPath: '.github/workflows/deploy.yml',
    }
    expect(actionRefKey(ref)).toBe('my-org/shared/.github/workflows/deploy.yml@main')
  })
})

describe('vendoredActionPath', () => {
  it('computes path for simple remote ref', () => {
    const ref: RemoteActionRef = {
      type: 'remote',
      owner: 'actions',
      repo: 'checkout',
      ref: 'v4',
      path: null,
    }
    expect(vendoredActionPath(ref)).toBe('.github/actions/actions/checkout/v4')
  })

  it('computes path for remote ref with sub-path', () => {
    const ref: RemoteActionRef = {
      type: 'remote',
      owner: 'actions',
      repo: 'cache',
      ref: 'v4',
      path: 'restore',
    }
    expect(vendoredActionPath(ref)).toBe('.github/actions/actions/cache/v4/restore')
  })
})

describe('vendoredWorkflowPath', () => {
  it('computes path for reusable workflow', () => {
    const ref: ReusableWorkflowRef = {
      type: 'reusable-workflow',
      owner: 'my-org',
      repo: 'shared',
      ref: 'main',
      workflowPath: '.github/workflows/deploy.yml',
    }
    expect(vendoredWorkflowPath(ref)).toBe(
      '.github/workflows/vendored/my-org/shared/main/.github/workflows/deploy.yml'
    )
  })
})
