import { PassThrough } from 'node:stream'

const createStdin = ({ isTTY = true } = {}) => {
  const stdin = new PassThrough()

  const rawModes = []

  return Object.assign(stdin, {
    isTTY,
    rawModes,
    setRawMode: (enabled) => rawModes.push(enabled)
  })
}

const flushInput = () => new Promise((resolve) => setImmediate(resolve))

const press = async (stdin, text) => {
  stdin.write(text)

  await flushInput()
}

const CTRL_C = '\u0003'

const CTRL_R = '\u0012'

const ALT_J = '\u001bj'

export { ALT_J, createStdin, CTRL_C, CTRL_R, press }
