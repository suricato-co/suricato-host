import { parseArguments } from './parse-arguments.js'

describe('parseArguments', () => {
  it('reads the command and camel-cases the flags', () => {
    const parsed = parseArguments(['android', '--ref', 'v2.4.6', '--host-path', '../host', '--no-install', '--device', 'emulator-5554'])

    expect(parsed).toEqual({
      command: 'android',
      flags: { device: 'emulator-5554', hostPath: '../host', noInstall: true, ref: 'v2.4.6' },
      positionals: []
    })
  })

  it('accepts --help and --version without a command', () => {
    expect(parseArguments(['--help']).flags.help).toBe(true)

    expect(parseArguments(['-v']).flags.version).toBe(true)
  })

  it('returns a null command when nothing is passed', () => {
    expect(parseArguments([]).command).toBeNull()
  })

  it('rejects an unknown command with the list of commands', () => {
    expect(() => parseArguments(['deploy'])).toThrow(expect.objectContaining({
      exitCode: 1,
      hint: expect.stringContaining('android, clean, debug, doctor, ios, reload, start, sync'),
      message: 'Unknown command "deploy".'
    }))
  })

  it('rejects an unknown flag', () => {
    expect(() => parseArguments(['start', '--fast'])).toThrow(expect.objectContaining({ exitCode: 1 }))
  })

  it('rejects a flag that does not apply to the command', () => {
    expect(() => parseArguments(['start', '--rebuild'])).toThrow('Flag --rebuild does not apply to "start".')
  })

  it('reads the doctor platform and rejects an unknown one', () => {
    expect(parseArguments(['doctor', 'ios']).positionals).toEqual(['ios'])

    expect(() => parseArguments(['doctor', 'windows'])).toThrow('Unknown platform "windows".')
  })
})
