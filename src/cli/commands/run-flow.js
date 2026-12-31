import { loadConfig } from '../../config/load-config.js'
import { resolveMiniApp } from '../../config/resolve-defaults.js'
import { createStepper } from '../../flow/create-stepper.js'
import { keepServersRunning } from '../../flow/keep-servers-running.js'
import { prepareHost } from '../../flow/prepare-host.js'
import { runOnDevice } from '../../flow/run-on-device.js'
import { serveApps } from '../../flow/serve-apps.js'
import { startLiveReload } from '../../flow/start-live-reload.js'

const TOTAL_STEPS = {
  device: 7,
  serve: 4,
  sync: 2
}

const runFlow = async ({ context, platform = null, stage }) => {
  const { cwd, env, exec, flags, lifecycle, logger } = context

  const { config, file } = await loadConfig({ cwd, explicit: flags.config })

  logger.debug(`config: ${file}`)

  const stepper = createStepper({ logger, total: TOTAL_STEPS[stage] })

  const { host, stateFile } = await prepareHost({ config, cwd, env, exec, flags, lifecycle, logger, nextStep: stepper.nextStep })

  if (lifecycle.isStopping()) {
    return
  }

  if (stage === 'sync') {
    stepper.finish()

    logger.success(`Host is ready at ${host.directory}`)

    return
  }

  const miniApp = await resolveMiniApp(config.miniApp, cwd)

  const { hostServer, miniAppServer } = await serveApps({ env, host, lifecycle, logger, miniApp, nextStep: stepper.nextStep })

  if (lifecycle.isStopping()) {
    return
  }

  const stopLiveReload = miniApp.liveReload ? startLiveReload({ hostPort: host.port, lifecycle, logger, miniAppPort: miniApp.port }) : () => {}

  try {
    if (stage === 'device') {
      await runOnDevice({ env, exec, flags, host, lifecycle, logger, miniApp, nextStep: stepper.nextStep, platform, stateFile })

      if (lifecycle.isStopping()) {
        return
      }
    }

    stepper.finish()

    await keepServersRunning({ lifecycle, logger, port: host.port, servers: [miniAppServer, hostServer] })
  } finally {
    stopLiveReload()
  }
}

export { runFlow }
