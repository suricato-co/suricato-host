import http from 'node:http'

import { resolveWarmupUrl, warmUpBundle } from './warm-up-bundle.js'

const listen = (handler) => new Promise((resolve) => {
  const server = http.createServer(handler)

  server.listen(0, '127.0.0.1', () => resolve(server))
})

const close = (server) => new Promise((resolve) => server.close(resolve))

describe('resolveWarmupUrl', () => {
  it('fills the platform and the port', () => {
    expect(resolveWarmupUrl({ path: '/index.bundle?platform={platform}&dev=true', platform: 'ios', port: 8081 }))
      .toBe('http://localhost:8081/index.bundle?platform=ios&dev=true')

    expect(resolveWarmupUrl({ path: 'main.{platform}.bundle', platform: 'android', port: 8081 }))
      .toBe('http://localhost:8081/main.android.bundle')
  })

  it('returns null when the warm-up is off', () => {
    expect(resolveWarmupUrl({ path: null, platform: 'android', port: 8081 })).toBeNull()
  })
})

describe('warmUpBundle', () => {
  it('downloads the whole bundle and reports its size', async () => {
    const server = await listen((request, response) => setTimeout(() => response.end('x'.repeat(2048)), 100))

    const result = await warmUpBundle({ timeout: 5000, url: `http://127.0.0.1:${server.address().port}/index.bundle` })

    await close(server)

    expect(result).toEqual(expect.objectContaining({ bytes: 2048, ok: true, status: 200 }))

    expect(result.seconds).toBeGreaterThanOrEqual(0.1)
  })

  it('reports a bad status without throwing', async () => {
    const server = await listen((request, response) => {
      response.statusCode = 404

      response.end('not found')
    })

    const result = await warmUpBundle({ timeout: 5000, url: `http://127.0.0.1:${server.address().port}/nope` })

    await close(server)

    expect(result).toEqual(expect.objectContaining({ ok: false, status: 404 }))
  })

  it('reports a timeout without throwing', async () => {
    const server = await listen(() => {})

    const result = await warmUpBundle({ timeout: 100, url: `http://127.0.0.1:${server.address().port}/slow` })

    server.closeAllConnections()

    await close(server)

    expect(result.ok).toBe(false)

    expect(result.error).toBeDefined()
  })
})
