import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { parseEnv } from 'node:util'

import { createCliError, EXIT_CODES } from '../cli/cli-error.js'

const describeError = (error, file) => {
  if (error.code === 'ENOENT') {
    return `host.envFile does not exist: ${file}`
  }

  return `Could not read host.envFile ${file}: ${error.message}`
}

const loadEnvFile = async ({ cwd, envFile }) => {
  if (!envFile) {
    return {}
  }

  const file = path.resolve(cwd, envFile)

  try {
    return parseEnv(await readFile(file, 'utf-8'))
  } catch (error) {
    throw createCliError({
      exitCode: EXIT_CODES.config,
      hint: 'Create the file with the variables the host needs (ask the host team for the values), or remove host.envFile from the config.',
      message: describeError(error, file)
    })
  }
}

const describeEnvFile = ({ envFile, variables }) => {
  const count = Object.keys(variables).length

  return `${envFile} (${count} variable${count === 1 ? '' : 's'})`
}

export { describeEnvFile, loadEnvFile }
