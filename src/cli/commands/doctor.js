import { existsSync } from 'node:fs'

import { loadConfig } from '../../config/load-config.js'
import { describeEnvFile, loadEnvFile } from '../../config/load-env-file.js'
import { resolveMiniApp } from '../../config/resolve-defaults.js'
import { getCacheDirectory, getCacheRoot } from '../../git/get-cache-directory.js'
import { resolveRemoteRef } from '../../git/resolve-ref.js'
import { parseDevices } from '../../native/android/adb.js'
import { isPortFree } from '../../network/is-port-free.js'
import { detectPackageManager } from '../../package-manager/detect-package-manager.js'
import { createCliError, EXIT_CODES } from '../cli-error.js'

const MINIMUM_NODE_MAJOR = 22

const createReport = (logger) => {
  const results = []

  const add = (status, message, hint) => {
    results.push(status)

    const mark = {
      fail: logger.colors.red('✖'),
      ok: logger.colors.green('✔'),
      skip: logger.colors.dim('-'),
      warn: logger.colors.yellow('!')
    }[status]

    logger.info(`${mark} ${message}`)

    if (hint) {
      logger.info(`  ${logger.colors.dim('→')} ${hint}`)
    }
  }

  return { add, failures: () => results.filter((status) => status === 'fail').length }
}

const firstLine = (text) => text.trim().split('\n')[0]

const checkNode = (report) => {
  const major = Number.parseInt(process.versions.node, 10)

  if (major >= MINIMUM_NODE_MAJOR) {
    report.add('ok', `Node ${process.versions.node}`)
  } else {
    report.add('fail', `Node ${process.versions.node} (needs ${MINIMUM_NODE_MAJOR} or newer)`, 'Install a newer Node, for example with `nvm install 24`.')
  }
}

const checkBinary = async ({ args = ['--version'], cwd, exec, hint, label, name, report, required = true }) => {
  const result = await exec(name, args, { cwd, timeout: 15000 })

  if (result.code === 0) {
    report.add('ok', `${label} ${firstLine(result.stdout || result.stderr)}`)

    return true
  }

  report.add(required ? 'fail' : 'warn', `${label} not found`, hint)

  return false
}

const checkConfig = async ({ cwd, flags, report }) => {
  try {
    const { config, file } = await loadConfig({ cwd, explicit: flags.config })

    report.add('ok', `Config ${file}`)

    return config
  } catch (error) {
    report.add('fail', error.message, error.details?.join('; ') || error.hint)

    return null
  }
}

const checkEnvFile = async ({ config, cwd, report }) => {
  const { envFile } = config.host

  if (!envFile) {
    return
  }

  try {
    const variables = await loadEnvFile({ cwd, envFile })

    report.add('ok', `Host env file ${describeEnvFile({ envFile, variables })}`)
  } catch (error) {
    report.add('fail', error.message, error.hint)
  }
}

const checkRepository = async ({ config, exec, report }) => {
  try {
    const refType = await resolveRemoteRef({ exec, ref: config.host.ref, repository: config.host.repository })

    report.add('ok', `Host ${config.host.repository} is reachable, ref "${config.host.ref}" is a ${refType}`)
  } catch (error) {
    report.add('fail', error.message, error.hint)
  }
}

const checkCache = async ({ config, env, exec, report }) => {
  const root = getCacheRoot(env)

  const directory = getCacheDirectory({ ref: config.host.ref, repository: config.host.repository, root })

  if (!existsSync(directory)) {
    report.add('skip', `Host not cloned yet (it will go to ${directory})`)

    return
  }

  const size = process.platform === 'win32' ? null : await exec('du', ['-sh', root], { timeout: 30000 })

  const sizeLabel = size?.code === 0 ? `, cache uses ${size.stdout.trim().split(/\s+/)[0]}` : ''

  report.add('ok', `Host cloned at ${directory}${sizeLabel}`)

  const packageManager = await detectPackageManager(directory, config.host.packageManager)

  await checkBinary({
    cwd: directory,
    exec,
    hint: `Install ${packageManager.name} (or run \`corepack enable\`).`,
    label: `Host package manager: ${packageManager.name}`,
    name: packageManager.name,
    report
  })
}

const checkPorts = async ({ config, report }) => {
  const targets = [
    { label: 'host', port: config.host.port },
    { label: 'mini app', port: config.miniApp.port }
  ]

  for (const { label, port } of targets) {
    if (await isPortFree(port)) {
      report.add('ok', `Port ${port} (${label}) is free`)
    } else {
      report.add('warn', `Port ${port} (${label}) is in use`, `\`lsof -i :${port}\` shows what is using it.`)
    }
  }
}

const checkAndroid = async ({ exec, report, required }) => {
  const found = await checkBinary({
    args: ['version'],
    exec,
    hint: 'Install the Android SDK platform-tools and add them to your PATH.',
    label: 'adb',
    name: 'adb',
    report,
    required
  })

  if (!found) {
    return
  }

  const result = await exec('adb', ['devices'])

  const devices = parseDevices(result.stdout).filter(({ state }) => state === 'device')

  if (devices.length > 0) {
    report.add('ok', `Android devices: ${devices.map(({ serial }) => serial).join(', ')}`)
  } else {
    report.add(required ? 'fail' : 'warn', 'No Android device connected', 'Start an emulator or plug in a device with USB debugging on.')
  }
}

const checkIos = async ({ exec, report, required }) => {
  if (process.platform !== 'darwin') {
    report.add(required ? 'fail' : 'skip', 'iOS needs macOS')

    return
  }

  const result = await exec('xcrun', ['simctl', 'list', 'devices', 'booted', '-j'], { timeout: 30000 })

  if (result.code !== 0) {
    report.add(required ? 'fail' : 'warn', 'Xcode simulator tools (xcrun simctl) not available', 'Install Xcode and run `sudo xcode-select -s /Applications/Xcode.app`.')

    return
  }

  const booted = Object.values(JSON.parse(result.stdout).devices ?? {}).flat().filter(({ state }) => state === 'Booted')

  if (booted.length > 0) {
    report.add('ok', `iOS simulators: ${booted.map(({ name }) => name).join(', ')}`)
  } else {
    report.add(required ? 'fail' : 'warn', 'No iOS simulator booted', 'Run `open -a Simulator`.')
  }
}

const doctor = async ({ cwd, env, exec, flags, logger, positionals }) => {
  const [platform = null] = positionals

  const report = createReport(logger)

  logger.info(logger.colors.bold('Environment'))

  checkNode(report)

  await checkBinary({ exec, hint: 'Install git: https://git-scm.com/downloads', label: 'git', name: 'git', report })

  logger.info('')

  logger.info(logger.colors.bold('Project'))

  const config = await checkConfig({ cwd, flags, report })

  if (config) {
    const miniApp = await resolveMiniApp(config.miniApp, cwd)

    await checkBinary({
      cwd,
      exec,
      hint: `Install ${miniApp.packageManager.name} (or run \`corepack enable\`).`,
      label: `Mini app "${miniApp.name}" package manager: ${miniApp.packageManager.name}`,
      name: miniApp.packageManager.name,
      report
    })

    await checkEnvFile({ config, cwd, report })

    await checkRepository({ config, exec, report })

    await checkCache({ config, env, exec, report })

    await checkPorts({ config, report })
  }

  logger.info('')

  logger.info(logger.colors.bold('Devices'))

  if (!platform || platform === 'android') {
    await checkAndroid({ exec, report, required: platform === 'android' })
  }

  if (!platform || platform === 'ios') {
    await checkIos({ exec, report, required: platform === 'ios' })
  }

  logger.info('')

  const failures = report.failures()

  if (failures > 0) {
    throw createCliError({
      exitCode: EXIT_CODES.environment,
      message: `${failures} problem${failures === 1 ? '' : 's'} found.`
    })
  }

  logger.success('Everything looks good.')
}

export { doctor }
