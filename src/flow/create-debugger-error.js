import { createCliError, EXIT_CODES } from '../cli/cli-error.js'

const createDebuggerError = ({ port, result }) => {
  if (result === 'no-app') {
    return createCliError({
      exitCode: EXIT_CODES.environment,
      hint: `Open a debug build of the app and check that it reaches the host on port ${port} (on Android, \`adb reverse tcp:${port} tcp:${port}\`).`,
      message: 'No compatible app is connected to the host.'
    })
  }

  if (result === 'unreachable') {
    return createCliError({
      exitCode: EXIT_CODES.environment,
      hint: `Check that the host is running on port ${port}, for example with \`suricato-host start\`.`,
      message: `The host dev server did not answer on port ${port}.`
    })
  }

  return createCliError({
    exitCode: EXIT_CODES.command,
    hint: 'Check the host logs for the reason.',
    message: 'The host dev server could not open React Native DevTools.'
  })
}

export { createDebuggerError }
