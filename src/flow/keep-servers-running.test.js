import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'

import { jest } from '@jest/globals'

import { createLogger } from '../logger/create-logger.js'
import { createLifecycle } from './create-lifecycle.js'
import { keepServersRunning } from './keep-servers-running.js'
import { createStdin, CTRL_C, press } from './shortcuts.fixtures.js'

const createServer = (label) => {
  let exit

  const exited = new Promise((resolve) => {
    exit = resolve
  })

  return { command: `start ${label}`, exit, exited, label, tail: [] }
}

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

const setup = ({ isTTY = true } = {}) => {
  const stdin = createStdin({ isTTY })

  const output = new PassThrough({ encoding: 'utf-8' })

  const lifecycle = createLifecycle({ processRef: new EventEmitter() })

  const servers = [createServer('cart'), createServer('host')]

  const { answer, fetchImpl } = createFetch()

  const running = keepServersRunning({
    fetchImpl,
    lifecycle,
    logger: createLogger({ stderr: output, stdout: output }),
    port: 8099,
    servers,
    stdin
  })

  return { answer, fetchImpl, lifecycle, readOutput: () => output.read() ?? '', running, servers, stdin }
}

describe('keepServersRunning', () => {
  it('announces the shortcuts and stops on Ctrl+C with the terminal restored', async () => {
    const { lifecycle, readOutput, running, stdin } = setup()

    expect(readOutput()).toContain('Ready. Press r to reload, j to open DevTools, Ctrl+C to stop.')

    await press(stdin, CTRL_C)

    await running

    expect(lifecycle.getReason()).toBe('signal')

    expect(stdin.rawModes).toEqual([true, false])
  })

  it('restores the terminal when a server dies', async () => {
    const { running, servers, stdin } = setup()

    servers[1].exit({ code: 7, signal: null })

    await expect(running).rejects.toThrow('The host dev server stopped (exit code 7).')

    expect(stdin.rawModes).toEqual([true, false])
  })

  it('opens the debugger on the host port, one call at a time', async () => {
    const { answer, fetchImpl, lifecycle, readOutput, running, stdin } = setup()

    await press(stdin, 'j')

    await press(stdin, 'jj')

    expect(fetchImpl).toHaveBeenCalledTimes(1)

    expect(fetchImpl).toHaveBeenCalledWith('http://localhost:8099/open-debugger', expect.objectContaining({ method: 'POST' }))

    await answer(200)

    expect(readOutput()).toContain('Opening React Native DevTools')

    await press(stdin, 'j')

    expect(fetchImpl).toHaveBeenCalledTimes(2)

    await lifecycle.stop('signal')

    await running
  })

  it('reloads through the host port', async () => {
    const { answer, fetchImpl, lifecycle, readOutput, running, stdin } = setup()

    await press(stdin, 'r')

    expect(fetchImpl).toHaveBeenCalledWith('http://localhost:8099/reload', expect.objectContaining({ method: 'POST' }))

    await answer(200)

    expect(readOutput()).toContain('Reload sent to the connected apps')

    await press(stdin, 'r')

    await answer(500)

    expect(readOutput()).toContain('The host dev server did not accept the reload.')

    expect(lifecycle.isStopping()).toBe(false)

    await lifecycle.stop('signal')

    await running
  })

  it('only warns when no app is connected', async () => {
    const { answer, lifecycle, readOutput, running, stdin } = setup()

    await press(stdin, 'j')

    await answer(404)

    const output = readOutput()

    expect(output).toContain('No compatible app is connected to the host.')

    expect(output).toContain('adb reverse tcp:8099 tcp:8099')

    expect(lifecycle.isStopping()).toBe(false)

    await lifecycle.stop('signal')

    await running
  })

  it('keeps the message and stdin as they were without a TTY', async () => {
    const { lifecycle, readOutput, running, stdin } = setup({ isTTY: false })

    expect(readOutput()).toContain('Ready. Press Ctrl+C to stop.')

    await lifecycle.stop('signal')

    await running

    expect(stdin.rawModes).toEqual([])
  })
})
