import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { resolveHost, resolveMiniApp, stripScope } from './resolve-defaults.js'

const createDirectory = (files) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'suricato-defaults-'))

  Object.entries(files).forEach(([file, content]) => {
    mkdirSync(path.dirname(path.join(directory, file)), { recursive: true })

    writeFileSync(path.join(directory, file), content)
  })

  return directory
}

describe('resolveMiniApp', () => {
  it('fills the name from package.json and the start command from the package manager', async () => {
    const directory = createDirectory({ 'package.json': '{"name":"@acme/cart"}', 'yarn.lock': '' })

    const miniApp = await resolveMiniApp({ port: 9001 }, directory)

    expect(miniApp).toEqual(expect.objectContaining({
      env: {},
      liveReload: false,
      name: 'cart',
      port: 9001,
      start: 'yarn run start',
      startTimeout: 120000
    }))
  })

  it('keeps what the config says', async () => {
    const directory = createDirectory({ 'package.json': '{"name":"cart"}' })

    const miniApp = await resolveMiniApp({ liveReload: true, name: 'home', port: 9001, start: 'pnpm start' }, directory)

    expect(miniApp.liveReload).toBe(true)

    expect(miniApp.name).toBe('home')

    expect(miniApp.start).toBe('pnpm start')
  })
})

describe('resolveHost', () => {
  it('derives commands from the host package manager', async () => {
    const directory = createDirectory({ 'android/build.gradle': '', 'package.json': '{"packageManager":"pnpm@11.22.0"}' })

    const host = await resolveHost({ port: 8081, ref: 'main', repository: 'x' }, { directory, ref: 'main' })

    expect(host).toEqual(expect.objectContaining({
      android: { applicationId: null, extraPorts: [], run: 'pnpm run android' },
      install: 'pnpm install --frozen-lockfile',
      ios: { bundleId: null, run: 'pnpm run ios' },
      mode: 'source',
      nativePaths: ['android', 'package.json'],
      start: 'pnpm run start',
      warmup: '/index.bundle?platform={platform}&dev=true'
    }))
  })

  it('uses the right install command for each package manager', async () => {
    const install = async (files) => (await resolveHost({ port: 1, ref: 'main', repository: 'x' }, { directory: createDirectory(files), ref: 'main' })).install

    expect(await install({ 'package-lock.json': '{}' })).toBe('npm ci')

    expect(await install({ 'bun.lock': '' })).toBe('bun install --frozen-lockfile')

    expect(await install({ 'package.json': '{"packageManager":"yarn@4.5.0"}' })).toBe('yarn install --immutable')

    expect(await install({ 'yarn.lock': '' })).toBe('yarn install --frozen-lockfile')
  })
})

describe('resolveHost env', () => {
  it('puts host.env on top of the env file', async () => {
    const directory = createDirectory({ 'package.json': '{}' })

    const host = await resolveHost({
      env: { LOCAL_REMOTES: 'cart', SHARED: 'config' },
      port: 1,
      ref: 'main',
      repository: 'x'
    }, { directory, fileEnv: { API_KEY: 'secret', SHARED: 'file' }, ref: 'main' })

    expect(host.env).toEqual({ API_KEY: 'secret', LOCAL_REMOTES: 'cart', SHARED: 'config' })
  })
})

describe('resolveHost warmup', () => {
  it('can be turned off or changed', async () => {
    const directory = createDirectory({ 'package.json': '{}' })

    const resolve = async (warmup) => (await resolveHost({ port: 1, ref: 'main', repository: 'x', warmup }, { directory, ref: 'main' })).warmup

    expect(await resolve(false)).toBeNull()

    expect(await resolve('/index.{platform}.bundle')).toBe('/index.{platform}.bundle')
  })
})

describe('stripScope', () => {
  it('removes the npm scope', () => {
    expect(stripScope('@acme/home')).toBe('home')

    expect(stripScope('home')).toBe('home')
  })
})
