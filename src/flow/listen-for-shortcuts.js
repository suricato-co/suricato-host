import readline from 'node:readline'

const listenForShortcuts = ({ onOpenDebugger, onStop, stdin = process.stdin }) => {
  if (!stdin.isTTY) {
    return () => {}
  }

  const handleKeypress = (_text, key) => {
    if (key.ctrl && key.name === 'c') {
      onStop()

      return
    }

    if (!key.ctrl && !key.meta && key.name === 'j') {
      onOpenDebugger()
    }
  }

  readline.emitKeypressEvents(stdin)

  stdin.setRawMode(true)

  stdin.on('keypress', handleKeypress)

  stdin.resume()

  return () => {
    stdin.off('keypress', handleKeypress)

    stdin.setRawMode(false)

    stdin.pause()
  }
}

export { listenForShortcuts }
