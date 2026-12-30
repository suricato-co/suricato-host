import readline from 'node:readline'

const listenForShortcuts = ({ onOpenDebugger, onReload, onStop, stdin = process.stdin }) => {
  if (!stdin.isTTY) {
    return () => {}
  }

  const handleKeypress = (_text, key) => {
    if (key.ctrl && key.name === 'c') {
      onStop()

      return
    }

    if (key.ctrl || key.meta) {
      return
    }

    if (key.name === 'j') {
      onOpenDebugger()
    }

    if (key.name === 'r') {
      onReload()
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
