import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'

import { runCli } from '../run-cli.js'

const listen = ({ status, url }) => new Promise((resolve) => {
  const server = http.createServer((request, response) => {
    response.statusCode = request.method === 'POST' && request.url === url ? status : 400

    response.end()
  })

  server.listen(0, '127.0.0.1', () => resolve(server))
})

const close = (server) => new Promise((resolve) => {
  server.close(resolve)

  server.closeAllConnections()
})

const runHostCommand = async ({ argv, port }) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'suricato-host-command-'))

  writeFileSync(path.join(directory, 'suricato-host.config.mjs'), `export default {
  host: { port: ${port}, ref: 'main', repository: 'https://example.com/acme/host.git' },
  miniApp: { port: 9001 }
}
`)

  const output = new PassThrough({ encoding: 'utf-8' })

  const code = await runCli({
    argv,
    cwd: directory,
    env: { NO_COLOR: '1' },
    processRef: new EventEmitter(),
    stderr: output,
    stdout: output
  })

  rmSync(directory, { force: true, recursive: true })

  return { code, output: output.read() }
}

const runAgainstHost = async ({ argv, status, url }) => {
  const server = await listen({ status, url })

  const result = await runHostCommand({ argv, port: server.address().port })

  await close(server)

  return result
}

const runWithoutHost = async ({ argv }) => {
  const server = await listen({ status: 200, url: '/' })

  const { port } = server.address()

  await close(server)

  return { ...await runHostCommand({ argv, port }), port }
}

export { runAgainstHost, runHostCommand, runWithoutHost }
