import { spawnSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'

const POLL_INTERVAL = 100

const isWindows = () => process.platform === 'win32'

const isGroupAlive = (pid) => {
  try {
    process.kill(-pid, 0)

    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

const signalGroup = (pid, signal) => {
  try {
    process.kill(-pid, signal)
  } catch {}
}

const killOnWindows = (pid) => spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' })

const waitForGroups = async (pids, timeout) => {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    if (!pids.some(isGroupAlive)) {
      return true
    }

    await sleep(POLL_INTERVAL)
  }

  return !pids.some(isGroupAlive)
}

const stopServers = async (servers, { timeout = 5000 } = {}) => {
  const pids = servers.map((server) => server.child.pid).filter(Boolean)

  if (isWindows()) {
    pids.forEach(killOnWindows)

    return
  }

  pids.forEach((pid) => signalGroup(pid, 'SIGTERM'))

  const stopped = await waitForGroups(pids, timeout)

  if (!stopped) {
    pids.forEach((pid) => signalGroup(pid, 'SIGKILL'))

    await waitForGroups(pids, 1000)
  }
}

export { isGroupAlive, stopServers }
