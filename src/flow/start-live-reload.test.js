import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'

import { jest } from '@jest/globals'

import { createLogger } from '../logger/create-logger.js'
import { createWebSocket } from '../network/web-socket.fixtures.js'
import { createLifecycle } from './create-lifecycle.js'
import { startLiveReload } from './start-live-reload.js'

const createFetch = () => {
  const answers = []

  const fetchImpl = jest.fn(() => new Promise((resolve) => {
    answers.push((status) => resolve({ status }))
  }))

  const answer = async (status) => {
    answers.shift()(status)

    await new Promise((resolve) => setImmediate(resolve))
  }

  return { answer, fetchImpl }
}

const setup = () => {
  const output = new PassThrough({ encoding: 'utf-8' })

  const lifecycle = createLifecycle({ processRef: new EventEmitter() })

  const { sockets, WebSocketImpl } = createWebSocket()

  const { answer, fetchImpl } = createFetch()

  const stop = startLiveReload({
    fetchImpl,
    hostPort: 8099,
    lifecycle,
    logger: createLogger({ stderr: output, stdout: output }),
    miniAppPort: 9101,
    WebSocketImpl
  })

  return { answer, fetchImpl, lifecycle, readOutput: () => output.read() ?? '', socket: sockets[0], stop }
}

describe('startLiveReload', () => {
  it('reloads through the host port when the mini app recompiles', async () => {
    const { answer, fetchImpl, readOutput, socket } = setup()

    socket.compile('a')

    expect(fetchImpl).not.toHaveBeenCalled()

    socket.compile('b')

    expect(fetchImpl).toHaveBeenCalledWith('http://localhost:8099/reload', expect.objectContaining({ method: 'POST' }))

    await answer(200)

    expect(readOutput()).toContain('Mini app changed, reload sent to the connected apps')
  })

  it('sends one more reload for everything compiled during a reload', async () => {
    const { answer, fetchImpl, socket } = setup()

    socket.compile('a')

    socket.compile('b')

    socket.compile('c')

    socket.compile('d')

    expect(fetchImpl).toHaveBeenCalledTimes(1)

    await answer(200)

    expect(fetchImpl).toHaveBeenCalledTimes(2)

    await answer(200)

    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('warns when the host refuses the reload and keeps watching', async () => {
    const { answer, fetchImpl, readOutput, socket } = setup()

    socket.compile('a')

    socket.compile('b')

    await answer(500)

    expect(readOutput()).toContain('The host dev server did not accept the reload.')

    socket.compile('c')

    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('warns when the mini app dev server has no compilation events', () => {
    const { readOutput, socket } = setup()

    socket.close()

    const output = readOutput()

    expect(output).toContain('Live reload is off: could not listen to the mini app dev server on port 9101.')

    expect(output).toContain('miniApp.liveReload needs a Re.Pack dev server.')
  })

  it('stays quiet while the servers stop', async () => {
    const { lifecycle, readOutput, socket } = setup()

    await lifecycle.stop('signal')

    socket.close()

    expect(readOutput()).toBe('')
  })
})
