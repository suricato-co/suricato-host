import net from 'node:net'

const LOOPBACK_HOSTS = ['127.0.0.1', '::1']

const connectTo = (port, host, timeout) => new Promise((resolve) => {
  const socket = net.connect({ host, port })

  const finish = (connected) => {
    socket.removeAllListeners()

    socket.destroy()

    resolve(connected)
  }

  socket.setTimeout(timeout)

  socket.once('connect', () => finish(true))

  socket.once('timeout', () => finish(false))

  socket.once('error', () => finish(false))
})

const canConnect = async (port, { timeout = 1000 } = {}) => {
  const results = await Promise.all(LOOPBACK_HOSTS.map((host) => connectTo(port, host, timeout)))

  return results.some(Boolean)
}

export { canConnect }
