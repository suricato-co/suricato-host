import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { createUnreachableError } from './create-unreachable-error.js'

const createDebuggerError = ({ port, result }) => {
  if (result === 'no-app') {
    return createCliError({
      exitCode: EXIT_CODES.environment,
      hint: `Open a debug build of the app and check that it reaches the host on port ${port} (on Android, \`adb reverse tcp:${port} tcp:${port}\`).`,
      message: 'No compatible app is connected to the host.'
    })
  }

  if (result === 'unreachable') {
    return createUnreachableError(port)
  }

  return createCliError({
    exitCode: EXIT_CODES.command,
    hint: 'Check the host logs for the reason.',
    message: 'The host dev server could not open React Native DevTools.'
  })
}

export { createDebuggerError }
