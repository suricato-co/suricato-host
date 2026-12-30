import { loadConfig } from '../../config/load-config.js'
import { createDebuggerError } from '../../flow/create-debugger-error.js'
import { openDebugger } from '../../network/open-debugger.js'

const debug = async ({ cwd, flags, logger }) => {
  const { config, file } = await loadConfig({ cwd, explicit: flags.config })

  logger.debug(`config: ${file}`)

  const { port } = config.host

  const result = await openDebugger({ port })

  if (result !== 'opened') {
    throw createDebuggerError({ port, result })
  }

  logger.success('Opening React Native DevTools')
}

export { debug }
