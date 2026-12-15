import { existsSync } from 'node:fs'
import { rm } from 'node:fs/promises'

import { loadConfig } from '../../config/load-config.js'
import { getCacheDirectory, getCacheRoot } from '../../git/get-cache-directory.js'

const removeDirectory = async ({ directory, logger }) => {
  if (!existsSync(directory)) {
    logger.info(`Nothing to clean: ${directory} does not exist.`)

    return
  }

  await rm(directory, { force: true, recursive: true })

  logger.success(`Removed ${directory}`)
}

const clean = async ({ cwd, env, flags, logger }) => {
  const root = getCacheRoot(env)

  if (flags.all) {
    await removeDirectory({ directory: root, logger })

    return
  }

  const { config } = await loadConfig({ cwd, explicit: flags.config })

  const directory = getCacheDirectory({ ref: flags.ref ?? config.host.ref, repository: config.host.repository, root })

  await removeDirectory({ directory, logger })
}

export { clean }
