import { createCliError, EXIT_CODES } from '../cli/cli-error.js'

const createUnreachableError = (port) => createCliError({
  exitCode: EXIT_CODES.environment,
  hint: `Check that the host is running on port ${port}, for example with \`suricato-host start\`.`,
  message: `The host dev server did not answer on port ${port}.`
})

export { createUnreachableError }
