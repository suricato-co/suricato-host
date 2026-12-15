import { createServerDiedError } from './serve-apps.js'

const keepServersRunning = async ({ lifecycle, logger, servers }) => {
  logger.info('')

  logger.success(`${logger.colors.bold('Ready.')} Press Ctrl+C to stop.`)

  const firstExit = Promise.race(servers.map((server) => server.exited.then((exit) => ({ exit, server }))))

  const outcome = await Promise.race([
    lifecycle.stopped.then(() => null),
    firstExit
  ])

  if (outcome && !lifecycle.isStopping()) {
    await lifecycle.stop('server-exit')

    throw createServerDiedError(outcome.server, outcome.exit)
  }
}

export { keepServersRunning }
