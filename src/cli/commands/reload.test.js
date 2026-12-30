import { runAgainstHost, runHostCommand, runWithoutHost } from './host-command.fixtures.js'

const runWithStatus = (status) => runAgainstHost({ argv: ['reload'], status, url: '/reload' })

describe('suricato-host reload', () => {
  it('calls the host on the port of the config', async () => {
    const { code, output } = await runWithStatus(200)

    expect(code).toBe(0)

    expect(output).toContain('Reload sent to the connected apps')
  })

  it('exits with 4 when the host has no reload endpoint', async () => {
    const { code, output } = await runWithStatus(404)

    expect(code).toBe(4)

    expect(output).toContain('The host needs a React Native dev server with the /reload endpoint.')
  })

  it('exits with 4 when the host fails to reload', async () => {
    const { code, output } = await runWithStatus(500)

    expect(code).toBe(4)

    expect(output).toContain('The host dev server did not accept the reload.')
  })

  it('exits with 2 when the host is not running', async () => {
    const { code, output, port } = await runWithoutHost({ argv: ['reload'] })

    expect(code).toBe(2)

    expect(output).toContain(`The host dev server did not answer on port ${port}.`)
  })

  it('rejects a flag that does not apply', async () => {
    const { code, output } = await runHostCommand({ argv: ['reload', '--ref', 'main'], port: 8081 })

    expect(code).toBe(1)

    expect(output).toContain('Flag --ref does not apply to "reload".')
  })
})
