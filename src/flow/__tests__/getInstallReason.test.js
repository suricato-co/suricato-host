import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { getInstallReason } from '../prepareHost.js'

const CURRENT = { file: 'pnpm-lock.yaml', hash: 'sha256:new' }

const WITH_DEPENDENCIES = { dependencies: { react: '19.3.0' } }

const createDirectory = ({ withNodeModules }) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'suricato-install-'))

  if (withNodeModules) {
    mkdirSync(path.join(directory, 'node_modules'))
  }

  return directory
}

describe('getInstallReason', () => {
  it('installs the first time', () => {
    const directory = createDirectory({ withNodeModules: true })

    expect(getInstallReason({ current: CURRENT, directory, packageJson: WITH_DEPENDENCIES, state: { lockfileHash: null } })).toBe('first install')
  })

  it('installs when the lockfile changed', () => {
    const directory = createDirectory({ withNodeModules: true })

    expect(getInstallReason({ current: CURRENT, directory, packageJson: WITH_DEPENDENCIES, state: { lockfileHash: 'sha256:old' } })).toBe('pnpm-lock.yaml changed')
  })

  it('skips when nothing changed', () => {
    const directory = createDirectory({ withNodeModules: true })

    expect(getInstallReason({ current: CURRENT, directory, packageJson: WITH_DEPENDENCIES, state: { lockfileHash: 'sha256:new' } })).toBeNull()
  })

  it('installs when node_modules is gone, but only if there is something to install', () => {
    const directory = createDirectory({ withNodeModules: false })

    const state = { lockfileHash: 'sha256:new' }

    expect(getInstallReason({ current: CURRENT, directory, packageJson: WITH_DEPENDENCIES, state })).toBe('node_modules is missing')

    expect(getInstallReason({ current: CURRENT, directory, packageJson: { name: 'no-deps' }, state })).toBeNull()

    expect(getInstallReason({ current: CURRENT, directory, packageJson: { workspaces: ['packages/*'] }, state })).toBe('node_modules is missing')
  })
})
