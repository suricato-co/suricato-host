import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'

import { runCli } from '../run-cli.js'

const listen = (status) => new Promise((resolve) => {
  const server = http.createServer((request, response) => {
    response.statusCode = request.method === 'POST' && request.url === '/open-debugger' ? status : 400

    response.end()
  })

  server.listen(0, '127.0.0.1', () => resolve(server))
})

const close = (server) => new Promise((resolve) => {
  server.close(resolve)

  server.closeAllConnections()
})

describe('suricato-host debug', () => {
  let directory

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'suricato-host-debug-'))
  })

  afterEach(() => rmSync(directory, { force: true, recursive: true }))

  const runDebug = async ({ args = [], port }) => {
    writeFileSync(path.join(directory, 'suricato-host.config.mjs'), `export default {
  host: { port: ${port}, ref: 'main', repository: 'https://example.com/acme/host.git' },
  miniApp: { port: 9001 }
}
`)

    const output = new PassThrough({ encoding: 'utf-8' })

    const code = await runCli({
      argv: ['debug', ...args],
      cwd: directory,
      env: { NO_COLOR: '1' },
      processRef: new EventEmitter(),
      stderr: output,
      stdout: output
    })

    return { code, output: output.read() }
  }

  const runWithStatus = async (status) => {
    const server = await listen(status)

    const result = await runDebug({ port: server.address().port })

    await close(server)

    return result
  }

  it('opens the debugger on the port of the config', async () => {
    const { code, output } = await runWithStatus(200)

    expect(code).toBe(0)

    expect(output).toContain('Opening React Native DevTools')
  })

  it('exits with 2 when no app is connected', async () => {
    const { code, output } = await runWithStatus(404)

    expect(code).toBe(2)

    expect(output).toContain('No compatible app is connected to the host.')
  })

  it('exits with 4 when the host fails to open it', async () => {
    const { code, output } = await runWithStatus(500)

    expect(code).toBe(4)

    expect(output).toContain('Check the host logs')
  })

  it('exits with 2 when the host is not running', async () => {
    const server = await listen(200)

    const { port } = server.address()

    await close(server)

    const { code, output } = await runDebug({ port })

    expect(code).toBe(2)

    expect(output).toContain(`The host dev server did not answer on port ${port}.`)
  })

  it('rejects a flag that does not apply', async () => {
    const { code, output } = await runDebug({ args: ['--ref', 'main'], port: 8081 })

    expect(code).toBe(1)

    expect(output).toContain('Flag --ref does not apply to "debug".')
  })
})
