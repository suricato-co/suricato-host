import { createColors } from './colors.js'

const createLogger = ({
  colorEnabled = false,
  stderr = process.stderr,
  stdout = process.stdout,
  verbose = false
} = {}) => {
  const colors = createColors(colorEnabled)

  const write = (stream, text) => stream.write(`${text}\n`)

  const debug = (message) => {
    if (verbose) {
      write(stdout, colors.dim(message))
    }
  }

  return {
    colorEnabled,
    colors,
    debug,
    error: (message) => write(stderr, `${colors.red('✖')} ${message}`),
    hint: (message) => write(stderr, `  ${colors.dim('→')} ${message}`),
    info: (message) => write(stdout, message),
    stderr,
    stdout,
    step: (index, total, message) => write(stdout, `${colors.cyan(`[${index}/${total}]`)} ${message}`),
    success: (message) => write(stdout, `${colors.green('✔')} ${message}`),
    verbose,
    warn: (message) => write(stderr, `${colors.yellow('!')} ${message}`)
  }
}

export { createLogger }
