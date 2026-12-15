import { setTimeout as sleep } from 'node:timers/promises'

import { canConnect } from './can-connect.js'

const waitForPort = async (port, { interval = 500, shouldStop = () => false, timeout = 120000 } = {}) => {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    if (shouldStop()) {
      return 'stopped'
    }

    if (await canConnect(port)) {
      return 'open'
    }

    await sleep(interval)
  }

  return 'timeout'
}

export { waitForPort }
