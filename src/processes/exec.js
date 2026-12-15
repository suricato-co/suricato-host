import { spawn } from 'node:child_process'

const NOT_FOUND_CODE = 127

const exec = (file, args = [], { cwd, env, timeout } = {}) => new Promise((resolve) => {
  let stdout = ''

  let stderr = ''

  let settled = false

  const finish = (result) => {
    if (!settled) {
      settled = true

      resolve({ stderr, stdout, ...result })
    }
  }

  const child = spawn(file, args, {
    cwd,
    env,
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout,
    windowsHide: true
  })

  child.stdout.on('data', (chunk) => {
    stdout += chunk
  })

  child.stderr.on('data', (chunk) => {
    stderr += chunk
  })

  child.on('error', (error) => finish({
    code: error.code === 'ENOENT' ? NOT_FOUND_CODE : 1,
    error,
    stderr: stderr || error.message
  }))

  child.on('close', (code, signal) => finish({ code: code ?? 1, signal }))
})

const createExec = ({ debug } = {}) => (file, args = [], options = {}) => {
  debug?.(`$ ${[file, ...args].join(' ')}${options.cwd ? `  (in ${options.cwd})` : ''}`)

  return exec(file, args, options)
}

export { createExec, exec, NOT_FOUND_CODE }
