import { reloadApp } from '../network/reload-app.js'
import { watchCompilations } from '../network/watch-compilations.js'
import { createReloadError } from './create-reload-error.js'

const startLiveReload = ({ fetchImpl, hostPort, lifecycle, logger, miniAppPort, WebSocketImpl }) => {
  let pending = false

  let running = false

  const sendReload = async () => {
    const result = await reloadApp({ fetchImpl, port: hostPort })

    if (lifecycle.isStopping()) {
      return
    }

    if (result === 'sent') {
      logger.success('Mini app changed, reload sent to the connected apps')

      return
    }

    const { hint, message } = createReloadError({ port: hostPort, result })

    logger.warn(message)

    logger.hint(hint)
  }

  const handleChange = async () => {
    pending = true

    if (running) {
      return
    }

    running = true

    while (pending && !lifecycle.isStopping()) {
      pending = false

      await sendReload()
    }

    running = false
  }

  const handleUnavailable = () => {
    if (lifecycle.isStopping()) {
      return
    }

    logger.warn(`Live reload is off: could not listen to the mini app dev server on port ${miniAppPort}.`)

    logger.hint('miniApp.liveReload needs a Re.Pack dev server. Reload with r, or remove the field from the config.')
  }

  return watchCompilations({
    onChange: handleChange,
    onUnavailable: handleUnavailable,
    port: miniAppPort,
    WebSocketImpl
  })
}

export { startLiveReload }
