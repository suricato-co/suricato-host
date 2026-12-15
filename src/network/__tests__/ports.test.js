import net from 'node:net'

import { isPortFree } from '../isPortFree.js'
import { waitForPort } from '../waitForPort.js'

const listen = () => new Promise((resolve) => {
  const server = net.createServer()

  server.listen(0, '127.0.0.1', () => resolve(server))
})

const close = (server) => new Promise((resolve) => server.close(resolve))

const getFreePort = async () => {
  const server = await listen()

  const { port } = server.address()

  await close(server)

  return port
}

describe('ports', () => {
  it('knows when a port is taken and when it is free', async () => {
    const server = await listen()

    const { port } = server.address()

    expect(await isPortFree(port)).toBe(false)

    await close(server)

    expect(await isPortFree(port)).toBe(true)
  })

  it('waits until the port opens', async () => {
    const port = await getFreePort()

    const server = net.createServer()

    setTimeout(() => server.listen(port, '127.0.0.1'), 200)

    expect(await waitForPort(port, { interval: 50, timeout: 5000 })).toBe('open')

    await close(server)
  })

  it('times out and can be stopped', async () => {
    const port = await getFreePort()

    expect(await waitForPort(port, { interval: 20, timeout: 100 })).toBe('timeout')

    expect(await waitForPort(port, { interval: 20, shouldStop: () => true, timeout: 1000 })).toBe('stopped')
  })
})
