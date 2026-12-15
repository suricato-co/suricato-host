import { pathToFileURL } from 'node:url'

import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { findConfigFile } from './find-config-file.js'
import { validateConfig } from './validate-config.js'

const importConfig = async (file) => {
  try {
    const module = await import(pathToFileURL(file).href)

    return module.default ?? module.config
  } catch (error) {
    throw createCliError({
      exitCode: EXIT_CODES.config,
      hint: error.code === 'ERR_MODULE_NOT_FOUND' ? 'Is @suricato-co/suricato-host installed in this project?' : undefined,
      message: `Could not load ${file}: ${error.message}`
    })
  }
}

const loadConfig = async ({ cwd, explicit }) => {
  const file = findConfigFile(cwd, explicit)

  const config = await importConfig(file)

  validateConfig(config, file)

  return { config, file }
}

export { loadConfig }
