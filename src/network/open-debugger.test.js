import http from 'node:http'

import { openDebugger } from './open-debugger.js'

const listen = (handler) => new Promise((resolve) => {
  const server = http.createServer(handler)

  server.listen(0, '127.0.0.1', () => resolve(server))
})

const close = (server) => new Promise((resolve) => {
  server.close(resolve)

  server.closeAllConnections()
})

const openWithStatus = async (status) => {
  const requests = []

  const server = await listen((request, response) => {
    requests.push(`${request.method} ${request.url}`)

    response.statusCode = status

    response.end()
  })

  const result = await openDebugger({ port: server.address().port })

  await close(server)

  return { requests, result }
}

describe('openDebugger', () => {
  it('posts to the open-debugger endpoint of the host', async () => {
    expect(await openWithStatus(200)).toEqual({ requests: ['POST /open-debugger'], result: 'opened' })
  })

  it('tells a missing app from a failure', async () => {
    expect((await openWithStatus(404)).result).toBe('no-app')

    expect((await openWithStatus(500)).result).toBe('failed')
  })

  it('reports a refused connection', async () => {
    const server = await listen(() => {})

    const { port } = server.address()

    await close(server)

    expect(await openDebugger({ port })).toBe('unreachable')
  })

  it('reports a timeout', async () => {
    const server = await listen(() => {})

    const result = await openDebugger({ port: server.address().port, timeout: 100 })

    await close(server)

    expect(result).toBe('unreachable')
  })
})
