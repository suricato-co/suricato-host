import { stopServers } from '../processes/stop-servers.js'

const SIGNALS = ['SIGINT', 'SIGTERM']

const createLifecycle = ({ processRef = process } = {}) => {
  const servers = []

  let stopping = false

  let reason = null

  let resolveStopped

  const stopped = new Promise((resolve) => {
    resolveStopped = resolve
  })

  const stop = async (nextReason) => {
    if (stopping) {
      return stopped
    }

    stopping = true

    reason = nextReason

    await stopServers(servers)

    resolveStopped(nextReason)

    return stopped
  }

  const handleSignal = () => {
    stop('signal')
  }

  SIGNALS.forEach((signal) => processRef.on(signal, handleSignal))

  const dispose = () => SIGNALS.forEach((signal) => processRef.off(signal, handleSignal))

  return {
    addServer: (server) => servers.push(server),
    dispose,
    getReason: () => reason,
    isStopping: () => stopping,
    servers,
    stop,
    stopped
  }
}

export { createLifecycle }
