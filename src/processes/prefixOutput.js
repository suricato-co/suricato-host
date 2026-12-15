const ANSI_PATTERN = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, 'g')

const stripAnsi = (text) => text.replace(ANSI_PATTERN, '')

const lastFrame = (line) => {
  const frames = line.split('\r').filter((frame) => stripAnsi(frame).trim() !== '')

  return frames.length > 0 ? frames[frames.length - 1] : ''
}

const prefixOutput = ({ flushDelay = 100, onLine }) => {
  let buffer = ''

  let timer = null

  const emit = (line) => {
    const frame = lastFrame(line)

    if (frame !== '' || line === '') {
      onLine(frame)
    }
  }

  const flush = () => {
    clearTimeout(timer)

    timer = null

    if (buffer !== '') {
      emit(buffer)

      buffer = ''
    }
  }

  const write = (chunk) => {
    buffer += chunk.toString()

    const lines = buffer.split('\n')

    buffer = lines.pop()

    lines.forEach(emit)

    clearTimeout(timer)

    timer = buffer === '' ? null : setTimeout(flush, flushDelay)
  }

  return { flush, write }
}

export { prefixOutput, stripAnsi }
