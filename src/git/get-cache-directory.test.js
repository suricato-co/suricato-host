import path from 'node:path'

import { getCacheDirectory, getCacheRoot, parseRepository, toRefSlug } from './get-cache-directory.js'

describe('parseRepository', () => {
  it('reads scp-like SSH URLs', () => {
    expect(parseRepository('git@github.com:acme/superapp-host.git')).toEqual({ host: 'github.com', name: 'superapp-host', owner: 'acme' })
  })

  it('reads HTTPS and ssh:// URLs', () => {
    expect(parseRepository('https://gitlab.com/acme/apps/host')).toEqual({ host: 'gitlab.com', name: 'host', owner: 'apps' })

    expect(parseRepository('ssh://git@example.com:2222/acme/host.git')).toEqual({ host: 'example.com', name: 'host', owner: 'acme' })
  })

  it('reads local paths and file:// URLs', () => {
    expect(parseRepository('/srv/git/acme/host.git')).toEqual({ host: 'local', name: 'host', owner: 'acme' })

    expect(parseRepository('file:///srv/git/acme/host.git')).toEqual({ host: 'local', name: 'host', owner: 'acme' })
  })
})

describe('toRefSlug', () => {
  it('keeps simple refs, flattens slashes and shortens SHAs', () => {
    expect(toRefSlug('main')).toBe('main')

    expect(toRefSlug('release/2.4')).toBe('release__2.4')

    expect(toRefSlug('0123456789abcdef0123456789abcdef01234567')).toBe('0123456789ab')
  })
})

describe('getCacheDirectory', () => {
  it('builds host/owner/name/ref under the root', () => {
    const directory = getCacheDirectory({ ref: 'v1.2.0', repository: 'git@github.com:acme/superapp-host.git', root: '/cache' })

    expect(directory).toBe(path.join('/cache', 'github.com', 'acme', 'superapp-host', 'v1.2.0'))
  })
})

describe('getCacheRoot', () => {
  it('uses SURICATO_HOST_HOME when set', () => {
    expect(getCacheRoot({ SURICATO_HOST_HOME: '/tmp/cache' })).toBe('/tmp/cache')

    expect(getCacheRoot({})).toMatch(/\.suricato-host$/)
  })
})
