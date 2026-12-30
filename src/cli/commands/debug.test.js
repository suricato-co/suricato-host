import { runAgainstHost, runHostCommand, runWithoutHost } from './host-command.fixtures.js'

const runWithStatus = (status) => runAgainstHost({ argv: ['debug'], status, url: '/open-debugger' })

describe('suricato-host debug', () => {
  it('calls the host on the port of the config', async () => {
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

    expect(output).toContain('The host dev server could not open React Native DevTools.')
  })

  it('exits with 2 when the host is not running', async () => {
    const { code, output, port } = await runWithoutHost({ argv: ['debug'] })

    expect(code).toBe(2)

    expect(output).toContain(`The host dev server did not answer on port ${port}.`)
  })

  it('rejects a flag that does not apply', async () => {
    const { code, output } = await runHostCommand({ argv: ['debug', '--ref', 'main'], port: 8081 })

    expect(code).toBe(1)

    expect(output).toContain('Flag --ref does not apply to "debug".')
  })
})
