const parseMessage = (data) => {
  try {
    const { action, body } = JSON.parse(data)

    return { action, hash: body?.hash, platform: body?.name }
  } catch {
    return {}
  }
}

const watchCompilations = ({ onChange, onUnavailable, port, WebSocketImpl = globalThis.WebSocket }) => {
  const compiled = new Map()

  const latest = new Map()

  let closed = false

  const handleMessage = ({ data }) => {
    const { action, hash, platform } = parseMessage(data)

    if (action === 'hash') {
      latest.set(platform, hash)
    }

    if (action !== 'ok' || !latest.has(platform)) {
      return
    }

    const previous = compiled.get(platform)

    const current = latest.get(platform)

    compiled.set(platform, current)

    if (previous !== undefined && previous !== current) {
      onChange()
    }
  }

  const handleClose = () => {
    if (!closed) {
      closed = true

      onUnavailable()
    }
  }

  const socket = new WebSocketImpl(`ws://localhost:${port}/__hmr`)

  socket.addEventListener('message', handleMessage)

  socket.addEventListener('close', handleClose)

  return () => {
    closed = true

    socket.close()
  }
}

export { watchCompilations }
