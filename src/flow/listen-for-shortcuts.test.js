import { jest } from '@jest/globals'

import { listenForShortcuts } from './listen-for-shortcuts.js'
import { ALT_J, createStdin, CTRL_C, press } from './shortcuts.fixtures.js'

const setup = (options) => {
  const stdin = createStdin(options)

  const onOpenDebugger = jest.fn()

  const onStop = jest.fn()

  const stopListening = listenForShortcuts({ onOpenDebugger, onStop, stdin })

  return { onOpenDebugger, onStop, stdin, stopListening }
}

describe('listenForShortcuts', () => {
  it('opens the debugger on j', async () => {
    const { onOpenDebugger, onStop, stdin } = setup()

    await press(stdin, 'j')

    expect(onOpenDebugger).toHaveBeenCalledTimes(1)

    expect(onStop).not.toHaveBeenCalled()
  })

  it('stops on Ctrl+C, which raw mode no longer turns into a signal', async () => {
    const { onOpenDebugger, onStop, stdin } = setup()

    await press(stdin, CTRL_C)

    expect(onStop).toHaveBeenCalledTimes(1)

    expect(onOpenDebugger).not.toHaveBeenCalled()
  })

  it('ignores the other keys', async () => {
    const { onOpenDebugger, onStop, stdin } = setup()

    await press(stdin, 'rdc1 \r')

    await press(stdin, ALT_J)

    expect(onOpenDebugger).not.toHaveBeenCalled()

    expect(onStop).not.toHaveBeenCalled()
  })

  it('restores the terminal and stops listening', async () => {
    const { onOpenDebugger, stdin, stopListening } = setup()

    expect(stdin.rawModes).toEqual([true])

    stopListening()

    expect(stdin.rawModes).toEqual([true, false])

    expect(stdin.isPaused()).toBe(true)

    expect(stdin.listenerCount('keypress')).toBe(0)

    await press(stdin, 'j')

    expect(onOpenDebugger).not.toHaveBeenCalled()
  })

  it('leaves stdin alone without a TTY', () => {
    const { stdin, stopListening } = setup({ isTTY: false })

    stopListening()

    expect(stdin.rawModes).toEqual([])

    expect(stdin.listenerCount('keypress')).toBe(0)

    expect(stdin.listenerCount('data')).toBe(0)
  })
})
