import net from 'node:net'

import { waitForPort } from './wait-for-port.js'

const close = (server) => new Promise((resolve) => server.close(resolve))

const getFreePort = () => new Promise((resolve) => {
  const server = net.createServer()

  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address()

    server.close(() => resolve(port))
  })
})

describe('waitForPort', () => {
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
