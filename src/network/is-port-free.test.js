import net from 'node:net'

import { isPortFree } from './is-port-free.js'

const listen = () => new Promise((resolve) => {
  const server = net.createServer()

  server.listen(0, '127.0.0.1', () => resolve(server))
})

const close = (server) => new Promise((resolve) => server.close(resolve))

describe('isPortFree', () => {
  it('knows when a port is taken and when it is free', async () => {
    const server = await listen()

    const { port } = server.address()

    expect(await isPortFree(port)).toBe(false)

    await close(server)

    expect(await isPortFree(port)).toBe(true)
  })
})
