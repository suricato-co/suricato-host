const EXIT_CODES = {
  command: 4,
  config: 1,
  environment: 2,
  git: 3,
  ok: 0,
  timeout: 5
}

const createCliError = ({ details = [], exitCode, hint, message }) => Object.assign(new Error(message), {
  details,
  exitCode,
  hint,
  isCliError: true
})

const isCliError = (error) => Boolean(error?.isCliError)

export { createCliError, EXIT_CODES, isCliError }
