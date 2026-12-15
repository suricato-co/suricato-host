import { existsSync } from 'node:fs'
import path from 'node:path'

import { createCliError, EXIT_CODES } from '../cli/cli-error.js'

const CONFIG_FILES = ['suricato-host.config.mjs', 'suricato-host.config.js', 'suricato-host.config.cjs']

const findConfigFile = (directory, explicit) => {
  if (explicit) {
    const file = path.resolve(directory, explicit)

    if (!existsSync(file)) {
      throw createCliError({
        exitCode: EXIT_CODES.config,
        message: `Config file not found: ${file}`
      })
    }

    return file
  }

  const found = CONFIG_FILES.map((name) => path.join(directory, name)).find((file) => existsSync(file))

  if (!found) {
    throw createCliError({
      exitCode: EXIT_CODES.config,
      hint: 'Create suricato-host.config.mjs in the mini app root. See https://github.com/suricato-co/suricato-host#quick-start',
      message: `No config file found in ${directory}.`
    })
  }

  return found
}

export { CONFIG_FILES, findConfigFile }
