import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { detectPackageManager } from './detect-package-manager.js'

const createDirectory = (files) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'suricato-pm-'))

  Object.entries(files).forEach(([file, content]) => writeFileSync(path.join(directory, file), content))

  return directory
}

describe('detectPackageManager', () => {
  it('prefers the config', async () => {
    const directory = createDirectory({ 'package.json': '{"packageManager":"pnpm@11.22.0"}' })

    expect(await detectPackageManager(directory, 'yarn')).toEqual({ name: 'yarn', source: 'config', version: null })
  })

  it('reads the packageManager field', async () => {
    const directory = createDirectory({ 'package.json': '{"packageManager":"pnpm@11.22.0"}', 'yarn.lock': '' })

    expect(await detectPackageManager(directory)).toEqual({ name: 'pnpm', source: 'packageManager', version: '11.22.0' })
  })

  it('falls back to the lockfile and then to npm', async () => {
    expect((await detectPackageManager(createDirectory({ 'bun.lockb': '' }))).name).toBe('bun')

    expect((await detectPackageManager(createDirectory({ 'package-lock.json': '{}' }))).name).toBe('npm')

    expect(await detectPackageManager(createDirectory({}))).toEqual({ name: 'npm', source: 'default', version: null })
  })
})
