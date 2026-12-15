import { setTimeout as sleep } from 'node:timers/promises'

import { prefixOutput } from '../prefixOutput.js'

const collect = (options = {}) => {
  const lines = []

  const output = prefixOutput({ onLine: (line) => lines.push(line), ...options })

  return { lines, output }
}

describe('prefixOutput', () => {
  it('emits whole lines', () => {
    const { lines, output } = collect()

    output.write('one\ntwo\n')

    expect(lines).toEqual(['one', 'two'])
  })

  it('joins a line split across chunks', () => {
    const { lines, output } = collect()

    output.write('hel')

    output.write('lo\n')

    expect(lines).toEqual(['hello'])
  })

  it('releases a partial line after the delay', async () => {
    const { lines, output } = collect({ flushDelay: 10 })

    output.write('waiting for device...')

    expect(lines).toEqual([])

    await sleep(30)

    expect(lines).toEqual(['waiting for device...'])
  })

  it('keeps only the last frame of a carriage-return progress line', () => {
    const { lines, output } = collect()

    output.write('10%\r50%\r100%\n')

    expect(lines).toEqual(['100%'])
  })

  it('flushes what is left', () => {
    const { lines, output } = collect()

    output.write('tail')

    output.flush()

    expect(lines).toEqual(['tail'])
  })
})
