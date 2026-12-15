import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { hashLockfile } from './hash-lockfile.js'

const createDirectory = (files) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'suricato-pm-'))

  Object.entries(files).forEach(([file, content]) => writeFileSync(path.join(directory, file), content))

  return directory
}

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
