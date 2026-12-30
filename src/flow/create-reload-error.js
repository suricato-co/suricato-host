import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { createUnreachableError } from './create-unreachable-error.js'

const createReloadError = ({ port, result }) => {
  if (result === 'unreachable') {
    return createUnreachableError(port)
  }

  return createCliError({
    exitCode: EXIT_CODES.command,
    hint: 'Check the host logs. The host needs a React Native dev server with the /reload endpoint.',
    message: 'The host dev server did not accept the reload.'
  })
}

export { createReloadError }
