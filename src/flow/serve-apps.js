import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { cleanHostEnv } from '../config/clean-host-env.js'
import { resolveEnv } from '../config/resolve-env.js'
import { PREFIX_COLORS } from '../logger/colors.js'
import { isPortFree } from '../network/is-port-free.js'
import { waitForPort } from '../network/wait-for-port.js'
import { startServer } from '../processes/start-server.js'

const createToolEnv = ({ deviceId = null, host, logger, miniApp }) => ({
  FORCE_COLOR: logger.colorEnabled ? '1' : undefined,
  SURICATO_HOST: '1',
  SURICATO_HOST_DEVICE: deviceId ?? undefined,
  SURICATO_HOST_DIR: host.directory,
  SURICATO_MINI_APP_DIR: miniApp.directory,
  SURICATO_MINI_APP_NAME: miniApp.name,
  SURICATO_MINI_APP_PORT: miniApp.port
})

const createEnvContext = ({ host, miniApp, platform }) => ({
  host: { directory: host.directory, port: host.port, ref: host.ref },
  miniApp: { directory: miniApp.directory, name: miniApp.name, port: miniApp.port },
  platform
})

const resolveHostEnv = ({ deviceId, env, host, logger, miniApp, platform }) => resolveEnv({
  at: 'host.env',
  base: cleanHostEnv(env, { miniAppDirectory: miniApp.directory }),
  context: createEnvContext({ host, miniApp, platform }),
  env: host.env,
  tool: createToolEnv({ deviceId, host, logger, miniApp })
})

const resolveMiniAppEnv = ({ env, host, logger, miniApp, platform }) => resolveEnv({
  at: 'miniApp.env',
  base: env,
  context: createEnvContext({ host, miniApp, platform }),
  env: miniApp.env,
  tool: createToolEnv({ host, logger, miniApp })
})

const assertPortsFree = async (targets) => {
  for (const { label, port } of targets) {
    if (!(await isPortFree(port))) {
      throw createCliError({
        exitCode: EXIT_CODES.environment,
        hint: `Stop whatever is listening on ${port} (\`lsof -i :${port}\` shows it), or change the port in the config.`,
        message: `Port ${port} (${label}) is already in use.`
      })
    }
  }
}

const describeExit = ({ code, signal }) => (signal ? `signal ${signal}` : `exit code ${code}`)

const createServerDiedError = (server, exit) => createCliError({
  details: server.tail.slice(-30),
  exitCode: EXIT_CODES.command,
  hint: `Check the "${server.command}" command and its output above.`,
  message: `The ${server.label} dev server stopped (${describeExit(exit)}).`
})

const waitForServer = async ({ lifecycle, port, server, timeout }) => {
  let exit = null

  server.exited.then((result) => {
    exit = result
  })

  const outcome = await waitForPort(port, { shouldStop: () => exit !== null || lifecycle.isStopping(), timeout })

  if (lifecycle.isStopping()) {
    return 'stopped'
  }

  if (outcome === 'timeout') {
    throw createCliError({
      details: server.tail.slice(-15),
      exitCode: EXIT_CODES.timeout,
      hint: `Make sure "${server.command}" listens on port ${port}, or raise startTimeout.`,
      message: `Timed out after ${Math.round(timeout / 1000)}s waiting for ${server.label} on port ${port}.`
    })
  }

  if (outcome === 'stopped' && exit) {
    throw createServerDiedError(server, exit)
  }

  return outcome
}

const serveApps = async ({ env, host, lifecycle, logger, miniApp, nextStep, platform }) => {
  nextStep('Starting dev servers')

  await assertPortsFree([
    { label: miniApp.name, port: miniApp.port },
    { label: 'host', port: host.port }
  ])

  const miniAppServer = startServer({
    color: logger.colors[PREFIX_COLORS[0]],
    command: miniApp.start,
    cwd: miniApp.directory,
    env: resolveMiniAppEnv({ env, host, logger, miniApp, platform }),
    label: miniApp.name,
    logger
  })

  lifecycle.addServer(miniAppServer)

  const hostServer = startServer({
    color: logger.colors[PREFIX_COLORS[1]],
    command: host.start,
    cwd: host.directory,
    env: resolveHostEnv({ env, host, logger, miniApp, platform }),
    label: 'host',
    logger
  })

  lifecycle.addServer(hostServer)

  nextStep(`Waiting for ports ${miniApp.port} and ${host.port}`)

  await Promise.all([
    waitForServer({ lifecycle, port: miniApp.port, server: miniAppServer, timeout: miniApp.startTimeout }),
    waitForServer({ lifecycle, port: host.port, server: hostServer, timeout: host.startTimeout })
  ])

  return { hostServer, miniAppServer }
}

export { createServerDiedError, createToolEnv, resolveHostEnv, serveApps }
