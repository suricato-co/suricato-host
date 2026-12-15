import { spawn } from 'node:child_process'

import { prefixOutput } from './prefix-output.js'

const TAIL_SIZE = 30

const startServer = ({ color, command, cwd, env, label, logger }) => {
  const tail = []

  const prefix = color(`[${label}]`)

  const child = spawn(command, {
    cwd,
    detached: process.platform !== 'win32',
    env,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  })

  const createLineWriter = (stream) => (line) => {
    tail.push(line)

    if (tail.length > TAIL_SIZE) {
      tail.shift()
    }

    stream.write(`${prefix} ${line}\n`)
  }

  const stdoutLines = prefixOutput({ onLine: createLineWriter(logger.stdout) })

  const stderrLines = prefixOutput({ onLine: createLineWriter(logger.stderr) })

  child.stdout.on('data', stdoutLines.write)

  child.stdout.on('end', stdoutLines.flush)

  child.stderr.on('data', stderrLines.write)

  child.stderr.on('end', stderrLines.flush)

  const exited = new Promise((resolve) => {
    child.on('error', (error) => resolve({ code: 127, error, signal: null }))

    child.on('exit', (code, signal) => resolve({ code, signal }))
  })

  logger.debug(`started ${label} (pid ${child.pid}): ${command}`)

  return { child, command, exited, label, tail }
}

export { startServer }
