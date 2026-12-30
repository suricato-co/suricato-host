import { openDebugger } from '../network/open-debugger.js'
import { reloadApp } from '../network/reload-app.js'
import { createDebuggerError } from './create-debugger-error.js'
import { createReloadError } from './create-reload-error.js'
import { listenForShortcuts } from './listen-for-shortcuts.js'
import { createServerDiedError } from './serve-apps.js'

const createShortcut = ({ createError, lifecycle, logger, port, run, successMessage, successResult }) => {
  let running = false

  return async () => {
    if (running) {
      return
    }

    running = true

    const result = await run()

    running = false

    if (lifecycle.isStopping()) {
      return
    }

    if (result === successResult) {
      logger.success(successMessage)

      return
    }

    const { hint, message } = createError({ port, result })

    logger.warn(message)

    logger.hint(hint)
  }
}

const keepServersRunning = async ({ fetchImpl, lifecycle, logger, port, servers, stdin = process.stdin }) => {
  const shortcuts = stdin.isTTY ? 'Press r to reload, j to open DevTools, Ctrl+C to stop.' : 'Press Ctrl+C to stop.'

  logger.info('')

  logger.success(`${logger.colors.bold('Ready.')} ${shortcuts}`)

  const stopListening = listenForShortcuts({
    onOpenDebugger: createShortcut({
      createError: createDebuggerError,
      lifecycle,
      logger,
      port,
      run: () => openDebugger({ fetchImpl, port }),
      successMessage: 'Opening React Native DevTools',
      successResult: 'opened'
    }),
    onReload: createShortcut({
      createError: createReloadError,
      lifecycle,
      logger,
      port,
      run: () => reloadApp({ fetchImpl, port }),
      successMessage: 'Reload sent to the connected apps',
      successResult: 'sent'
    }),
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
