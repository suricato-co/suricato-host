import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { detectPackageManager } from '../detectPackageManager.js'
import { hashLockfile } from '../hashLockfile.js'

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

describe('hashLockfile', () => {
  it('hashes the lockfile and changes when it changes', async () => {
    const directory = createDirectory({ 'pnpm-lock.yaml': 'a' })

    const first = await hashLockfile(directory)

    writeFileSync(path.join(directory, 'pnpm-lock.yaml'), 'b')

    const second = await hashLockfile(directory)

    expect(first.file).toBe('pnpm-lock.yaml')

    expect(first.hash).toMatch(/^sha256:[0-9a-f]{64}$/)

    expect(second.hash).not.toBe(first.hash)
  })

  it('uses package.json when there is no lockfile', async () => {
    expect((await hashLockfile(createDirectory({ 'package.json': '{}' }))).file).toBe('package.json')
  })
})
