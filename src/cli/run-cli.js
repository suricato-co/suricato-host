import { readFileSync } from 'node:fs'

import { createLifecycle } from '../flow/create-lifecycle.js'
import { isColorEnabled } from '../logger/colors.js'
import { createLogger } from '../logger/create-logger.js'
import { createExec } from '../processes/exec.js'
import { EXIT_CODES, isCliError } from './cli-error.js'
import { clean } from './commands/clean.js'
import { debug } from './commands/debug.js'
import { doctor } from './commands/doctor.js'
import { android, ios, start, sync } from './commands/flow-commands.js'
import { reload } from './commands/reload.js'
import { createHelpText } from './help-text.js'
import { parseArguments } from './parse-arguments.js'

const COMMAND_HANDLERS = { android, clean, debug, doctor, ios, reload, start, sync }

const readVersion = () => JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf-8')).version

const reportError = (logger, error) => {
  if (!isCliError(error)) {
    logger.error(`Unexpected error: ${error.stack ?? error.message}`)

    logger.hint('Please report it at https://github.com/suricato-co/suricato-host/issues')

    return EXIT_CODES.command
  }

  logger.error(error.message)

  error.details.forEach((detail) => logger.info(`    ${logger.colors.dim(detail)}`))

  if (error.hint) {
    logger.hint(error.hint)
  }

  return error.exitCode
}

const runCli = async ({
  argv = process.argv.slice(2),
  cwd = process.cwd(),
  env = process.env,
  processRef = process,
  stderr = process.stderr,
  stdout = process.stdout
} = {}) => {
  const verbose = argv.includes('--verbose')

  const logger = createLogger({ colorEnabled: isColorEnabled({ env, stream: stdout }), stderr, stdout, verbose })

  const version = readVersion()

  let parsed

  try {
    parsed = parseArguments(argv)
  } catch (error) {
    return reportError(logger, error)
  }

  if (parsed.flags.version) {
    logger.info(version)

    return EXIT_CODES.ok
  }

  if (parsed.flags.help || !parsed.command) {
    stdout.write(createHelpText({ colors: logger.colors, version }))

    return parsed.command || parsed.flags.help ? EXIT_CODES.ok : EXIT_CODES.config
  }

  logger.info(`${logger.colors.bold('suricato-host')} ${logger.colors.dim(version)}`)

  const lifecycle = createLifecycle({ processRef })

  const context = {
    cwd,
    env,
    exec: createExec({ debug: logger.debug }),
    flags: parsed.flags,
    lifecycle,
    logger,
    positionals: parsed.positionals
  }

  try {
    await COMMAND_HANDLERS[parsed.command](context)

    if (lifecycle.getReason() === 'signal') {
      await lifecycle.stopped

      logger.info('')

      logger.info('Stopped.')
    }

    return EXIT_CODES.ok
  } catch (error) {
    if (lifecycle.getReason() === 'signal') {
      await lifecycle.stopped

      logger.info('')

      logger.info('Stopped.')

      return EXIT_CODES.ok
    }

    await lifecycle.stop('error')

    return reportError(logger, error)
  } finally {
    await lifecycle.stop('done')

    lifecycle.dispose()
  }
}

export { runCli }
