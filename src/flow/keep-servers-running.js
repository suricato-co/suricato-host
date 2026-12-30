import { openDebugger } from '../network/open-debugger.js'
import { createDebuggerError } from './create-debugger-error.js'
import { listenForShortcuts } from './listen-for-shortcuts.js'
import { createServerDiedError } from './serve-apps.js'

const createDebuggerShortcut = ({ fetchImpl, lifecycle, logger, port }) => {
  let opening = false

  return async () => {
    if (opening) {
      return
    }

    opening = true

    const result = await openDebugger({ fetchImpl, port })

    opening = false

    if (lifecycle.isStopping()) {
      return
    }

    if (result === 'opened') {
      logger.success('Opening React Native DevTools')

      return
    }

    const { hint, message } = createDebuggerError({ port, result })

    logger.warn(message)

    logger.hint(hint)
  }
}

const keepServersRunning = async ({ fetchImpl, lifecycle, logger, port, servers, stdin = process.stdin }) => {
  const shortcuts = stdin.isTTY ? 'Press j to open DevTools, Ctrl+C to stop.' : 'Press Ctrl+C to stop.'

  logger.info('')

  logger.success(`${logger.colors.bold('Ready.')} ${shortcuts}`)

  const stopListening = listenForShortcuts({
    onOpenDebugger: createDebuggerShortcut({ fetchImpl, lifecycle, logger, port }),
    onStop: () => lifecycle.stop('signal'),
    stdin
  })

  try {
    const firstExit = Promise.race(servers.map((server) => server.exited.then((exit) => ({ exit, server }))))

    const outcome = await Promise.race([
      lifecycle.stopped.then(() => null),
      firstExit
    ])

    if (outcome && !lifecycle.isStopping()) {
      await lifecycle.stop('server-exit')

      throw createServerDiedError(outcome.server, outcome.exit)
    }
  } finally {
    stopListening()
  }
}

export { keepServersRunning }
