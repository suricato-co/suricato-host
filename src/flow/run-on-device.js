import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { computeFingerprint } from '../native/compute-fingerprint.js'
import { PLATFORMS } from '../native/platforms.js'
import { runCommand } from '../processes/run-command.js'
import { readState, updateState } from '../state/host-state.js'
import { resolveHostEnv } from './serve-apps.js'
import { resolveWarmupUrl, warmUpBundle } from './warm-up-bundle.js'

const getBuildReason = async ({ appId, deviceId, exec, fingerprint, flags, platform, state, stateKey }) => {
  if (flags.rebuild) {
    return 'forced (--rebuild)'
  }

  if (!appId) {
    return `no ${platform === 'android' ? 'host.android.applicationId' : 'host.ios.bundleId'} set, so it always builds`
  }

  const installed = await PLATFORMS[platform].isAppInstalled(exec, deviceId, appId)

  if (!installed) {
    return 'the app is not installed on this device'
  }

  const previous = state.native[stateKey]

  if (!previous) {
    return 'first build on this device'
  }

  return previous !== fingerprint ? 'native code changed' : null
}

const warmUpHostBundle = async ({ host, logger, nextStep, platform }) => {
  const url = resolveWarmupUrl({ path: host.warmup, platform, port: host.port })

  if (!url) {
    nextStep('Skipping the bundle warm-up (host.warmup is off)')

    return
  }

  nextStep(`Warming up the host bundle (${url})`)

  const result = await warmUpBundle({ timeout: host.startTimeout, url })

  if (result.ok) {
    logger.info(`  ready in ${result.seconds.toFixed(1)}s (${(result.bytes / 1024 / 1024).toFixed(1)} MB)`)

    return
  }

  logger.warn(`Could not warm up the bundle (${result.error ?? `HTTP ${result.status}`}). Going on; set host.warmup to the right path, or to false.`)
}

const reportLocalNetwork = (logger, access) => {
  if (access.status === 'granted') {
    logger.info(logger.colors.dim(`  Granted ${access.permission} (Android API ${access.sdk}), so the app can reach the dev servers`))

    return
  }

  if (access.status === 'failed') {
    logger.warn(`Could not grant ${access.permission} (${access.error}). If the app shows "Unable to load script", accept the permission prompt on the device.`)
  }
}

const allowLocalNetwork = async ({ appId, deviceId, exec, logger, target }) => {
  const access = await target.allowLocalNetwork(exec, deviceId, appId)

  reportLocalNetwork(logger, access)

  return access.status === 'granted'
}

const runOnDevice = async ({ env, exec, flags, host, lifecycle, logger, miniApp, nextStep, platform, stateFile }) => {
  const target = PLATFORMS[platform]

  const deviceId = target.selectTarget(await target.listTargets(exec), flags.device)

  const ports = [...new Set([host.port, miniApp.port, ...(platform === 'android' ? host.android.extraPorts : [])])]

  if (platform === 'android') {
    nextStep(`Reversing ports on ${deviceId}: ${ports.join(', ')}`)
  } else {
    nextStep(`Using simulator ${deviceId}`)
  }

  await target.prepareTarget(exec, deviceId, ports)

  await warmUpHostBundle({ host, logger, nextStep, platform })

  const appId = target.getAppId(host)

  const fingerprint = await computeFingerprint({ directory: host.directory, paths: host.nativePaths })

  const state = await readState(stateFile)

  const stateKey = `${platform}:${await target.getDeviceKey(exec, deviceId)}`

  const reason = await getBuildReason({ appId, deviceId, exec, fingerprint, flags, platform, state, stateKey })

  if (!reason) {
    nextStep(`Native code unchanged, opening ${appId}`)

    const granted = await allowLocalNetwork({ appId, deviceId, exec, logger, target })

    if (granted) {
      await target.restartApp(exec, deviceId, appId)
    } else {
      await target.launchApp(exec, deviceId, appId)
    }

    return { built: false, deviceId }
  }

  const command = target.getRunCommand(host)

  nextStep(`Building and installing the host (${reason})`)

  logger.info(logger.colors.dim(`  $ ${command}`))

  const runEnv = resolveHostEnv({ deviceId, env, host, logger, miniApp })

  const result = await runCommand(command, { cwd: host.directory, env: { ...runEnv, ...target.getRunEnv(deviceId) } })

  if (lifecycle.isStopping()) {
    return { built: false, deviceId }
  }

  if (result.code !== 0) {
    throw createCliError({
      exitCode: EXIT_CODES.command,
      hint: `Fix the build error above, or set host.${platform}.run in the config.`,
      message: `"${command}" failed with exit code ${result.code}.`
    })
  }

  await updateState(stateFile, (previous) => ({
    ...previous,
    native: { ...previous.native, [stateKey]: fingerprint }
  }))

  if (appId && await allowLocalNetwork({ appId, deviceId, exec, logger, target })) {
    logger.info(logger.colors.dim(`  Restarting ${appId} to use it`))

    await target.restartApp(exec, deviceId, appId)
  }

  return { built: true, deviceId }
}

export { getBuildReason, runOnDevice }
