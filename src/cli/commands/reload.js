import { loadConfig } from '../../config/load-config.js'
import { createReloadError } from '../../flow/create-reload-error.js'
import { reloadApp } from '../../network/reload-app.js'

const reload = async ({ cwd, flags, logger }) => {
  const { config, file } = await loadConfig({ cwd, explicit: flags.config })

  logger.debug(`config: ${file}`)

  const { port } = config.host

  const result = await reloadApp({ port })

  if (result !== 'sent') {
    throw createReloadError({ port, result })
  }

  logger.success('Reload sent to the connected apps')
}

export { reload }
