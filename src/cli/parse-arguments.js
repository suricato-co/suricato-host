import { parseArgs } from 'node:util'

import { createCliError, EXIT_CODES } from './cli-error.js'

const COMMANDS = ['android', 'clean', 'debug', 'doctor', 'ios', 'reload', 'start', 'sync']

const OPTIONS = {
  'all': { type: 'boolean' },
  'config': { type: 'string' },
  'device': { type: 'string' },
  'help': { short: 'h', type: 'boolean' },
  'host-path': { type: 'string' },
  'no-install': { type: 'boolean' },
  'offline': { type: 'boolean' },
  'rebuild': { type: 'boolean' },
  'ref': { type: 'string' },
  'verbose': { type: 'boolean' },
  'version': { short: 'v', type: 'boolean' }
}

const SYNC_FLAGS = ['config', 'host-path', 'no-install', 'offline', 'ref', 'verbose']

const ALLOWED_FLAGS = {
  android: [...SYNC_FLAGS, 'device', 'rebuild'],
  clean: ['all', 'config', 'ref', 'verbose'],
  debug: ['config', 'verbose'],
  doctor: ['config', 'verbose'],
  ios: [...SYNC_FLAGS, 'device', 'rebuild'],
  reload: ['config', 'verbose'],
  start: SYNC_FLAGS,
  sync: SYNC_FLAGS
}

const toCamelCase = (name) => name.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase())

const parseArguments = (argv) => {
  let parsed

  try {
    parsed = parseArgs({ allowPositionals: true, args: argv, options: OPTIONS, strict: true })
  } catch (error) {
    throw createCliError({
      exitCode: EXIT_CODES.config,
      hint: 'Run `suricato-host --help` to see the available flags.',
      message: error.message
    })
  }

  const { positionals, values } = parsed

  const [command, ...rest] = positionals

  const flags = Object.fromEntries(Object.entries(values).map(([name, value]) => [toCamelCase(name), value]))

  if (values.help || values.version || !command) {
    return { command: command ?? null, flags, positionals: rest }
  }

  if (!COMMANDS.includes(command)) {
    throw createCliError({
      exitCode: EXIT_CODES.config,
      hint: `Available commands: ${COMMANDS.join(', ')}.`,
      message: `Unknown command "${command}".`
    })
  }

  const invalidFlags = Object.keys(values).filter((name) => !ALLOWED_FLAGS[command].includes(name))

  if (invalidFlags.length > 0) {
    throw createCliError({
      exitCode: EXIT_CODES.config,
      hint: `Flags accepted by "${command}": ${ALLOWED_FLAGS[command].map((name) => `--${name}`).join(', ')}.`,
      message: `Flag ${invalidFlags.map((name) => `--${name}`).join(', ')} does not apply to "${command}".`
    })
  }

  if (command === 'doctor' && rest.length > 0 && !['android', 'ios'].includes(rest[0])) {
    throw createCliError({
      exitCode: EXIT_CODES.config,
      hint: 'Use `suricato-host doctor`, `suricato-host doctor android` or `suricato-host doctor ios`.',
      message: `Unknown platform "${rest[0]}".`
    })
  }

  return { command, flags, positionals: rest }
}

export { ALLOWED_FLAGS, COMMANDS, parseArguments }
