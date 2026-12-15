import { spawn } from 'node:child_process'

import { NOT_FOUND_CODE } from './exec.js'

const runCommand = (command, { cwd, env, stdio = 'inherit' } = {}) => new Promise((resolve) => {
  let settled = false

  const finish = (result) => {
    if (!settled) {
      settled = true

      resolve(result)
    }
  }

  const child = spawn(command, { cwd, env, shell: true, stdio })

  child.on('error', (error) => finish({ code: NOT_FOUND_CODE, error }))

  child.on('close', (code, signal) => finish({ code: code ?? 1, signal }))
})

export { runCommand }
