import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { computeFingerprint } from './compute-fingerprint.js'

const write = (directory, file, content) => {
  mkdirSync(path.dirname(path.join(directory, file)), { recursive: true })

  writeFileSync(path.join(directory, file), content)
}

const createHost = () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'suricato-fingerprint-'))

  write(directory, 'android/app/build.gradle', 'applicationId "com.acme"')

  write(directory, 'android/settings.gradle', 'include ":app"')

  write(directory, 'package.json', '{}')

  return directory
}

const PATHS = ['android', 'package.json', 'ios']

describe('computeFingerprint', () => {
  it('is stable for the same content', async () => {
    const directory = createHost()

    const first = await computeFingerprint({ directory, paths: PATHS })

    expect(first).toMatch(/^sha256:[0-9a-f]{64}$/)

    expect(await computeFingerprint({ directory, paths: [...PATHS].reverse() })).toBe(first)
  })

  it('changes when a native file changes', async () => {
    const directory = createHost()

    const before = await computeFingerprint({ directory, paths: PATHS })

    write(directory, 'android/app/build.gradle', 'applicationId "com.acme.next"')

    expect(await computeFingerprint({ directory, paths: PATHS })).not.toBe(before)
  })

  it('ignores build output and IDE files', async () => {
    const directory = createHost()

    const before = await computeFingerprint({ directory, paths: PATHS })

    write(directory, 'android/app/build/outputs/app.apk', 'binary')

    write(directory, 'android/.gradle/cache', 'x')

    write(directory, 'android/app/app.iml', 'x')

    expect(await computeFingerprint({ directory, paths: PATHS })).toBe(before)
  })

  it('changes when a listed path appears or disappears', async () => {
    const directory = createHost()

    const before = await computeFingerprint({ directory, paths: PATHS })

    write(directory, 'ios/Podfile', 'platform :ios')

    const withIos = await computeFingerprint({ directory, paths: PATHS })

    rmSync(path.join(directory, 'ios'), { recursive: true })

    expect(withIos).not.toBe(before)

    expect(await computeFingerprint({ directory, paths: PATHS })).toBe(before)
  })
})
