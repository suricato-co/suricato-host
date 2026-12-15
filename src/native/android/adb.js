import { createCliError, EXIT_CODES } from '../../cli/cli-error.js'
import { NOT_FOUND_CODE } from '../../processes/exec.js'

const ADB_HINT = 'Install the Android SDK platform-tools and make sure `adb` is in your PATH.'

const assertAdbResult = (result, message) => {
  if (result.code === NOT_FOUND_CODE) {
    throw createCliError({ exitCode: EXIT_CODES.environment, hint: ADB_HINT, message: '`adb` was not found.' })
  }

  if (result.code !== 0) {
    throw createCliError({
      details: [result.stderr.trim()].filter(Boolean),
      exitCode: EXIT_CODES.environment,
      message
    })
  }

  return result.stdout
}

const parseDevices = (output) => output
  .split('\n')
  .slice(1)
  .map((line) => line.trim().split(/\s+/))
  .filter(([serial, state]) => serial && state)
  .map(([serial, state]) => ({ serial, state }))

const listDevices = async (exec) => {
  const output = assertAdbResult(await exec('adb', ['devices']), 'Could not list Android devices.')

  return parseDevices(output)
}

const selectDevice = (devices, requested) => {
  const ready = devices.filter(({ state }) => state === 'device')

  if (requested) {
    const match = ready.find(({ serial }) => serial === requested)

    if (!match) {
      throw createCliError({
        details: ready.map(({ serial }) => `available: ${serial}`),
        exitCode: EXIT_CODES.environment,
        message: `Android device "${requested}" is not connected.`
      })
    }

    return match.serial
  }

  if (ready.length === 0) {
    throw createCliError({
      details: devices.map(({ serial, state }) => `${serial}: ${state}`),
      exitCode: EXIT_CODES.environment,
      hint: 'Start an emulator (for example `emulator -avd <name>`) or plug in a device with USB debugging on.',
      message: 'No Android device is connected.'
    })
  }

  if (ready.length > 1) {
    throw createCliError({
      details: ready.map(({ serial }) => serial),
      exitCode: EXIT_CODES.environment,
      hint: 'Pick one with --device <serial>.',
      message: 'More than one Android device is connected.'
    })
  }

  return ready[0].serial
}

const reversePorts = async (exec, serial, ports) => {
  for (const port of ports) {
    assertAdbResult(
      await exec('adb', ['-s', serial, 'reverse', `tcp:${port}`, `tcp:${port}`]),
      `Could not reverse port ${port} on ${serial}.`
    )
  }
}

const getDeviceKey = async (exec, serial) => {
  if (!serial.startsWith('emulator-')) {
    return serial
  }

  const result = await exec('adb', ['-s', serial, 'emu', 'avd', 'name'])

  const name = result.code === 0 ? result.stdout.split('\n')[0].trim() : ''

  return name && name !== 'OK' ? `avd:${name}` : serial
}

const isAppInstalled = async (exec, serial, applicationId) => {
  const result = await exec('adb', ['-s', serial, 'shell', 'pm', 'path', applicationId])

  return result.code === 0 && result.stdout.includes('package:')
}

const parseLauncherActivity = (output) => output
  .split('\n')
  .map((line) => line.trim())
  .find((line) => /^[\w.]+\/[\w.$]+$/.test(line)) ?? null

const resolveLauncherActivity = async (exec, serial, applicationId) => {
  const result = await exec('adb', [
    '-s',
    serial,
    'shell',
    'cmd',
    'package',
    'resolve-activity',
    '--brief',
    '-a',
    'android.intent.action.MAIN',
    '-c',
    'android.intent.category.LAUNCHER',
    applicationId
  ])

  return result.code === 0 ? parseLauncherActivity(result.stdout) : null
}

const createLaunchError = (serial, applicationId, output) => createCliError({
  details: [output.trim()].filter(Boolean),
  exitCode: EXIT_CODES.command,
  hint: 'Check host.android.applicationId.',
  message: `Could not open ${applicationId} on ${serial}.`
})

const launchApp = async (exec, serial, applicationId) => {
  const activity = await resolveLauncherActivity(exec, serial, applicationId)

  if (activity) {
    const output = assertAdbResult(
      await exec('adb', ['-s', serial, 'shell', 'am', 'start', '-n', activity]),
      `Could not open ${applicationId} on ${serial}.`
    )

    if (/^Error/m.test(output)) {
      throw createLaunchError(serial, applicationId, output)
    }

    return
  }

  const output = assertAdbResult(
    await exec('adb', ['-s', serial, 'shell', 'monkey', '--pct-syskeys', '0', '-p', applicationId, '-c', 'android.intent.category.LAUNCHER', '1']),
    `Could not open ${applicationId} on ${serial}.`
  )

  if (/No activities found|aborted/i.test(output)) {
    throw createLaunchError(serial, applicationId, output)
  }
}

const LOCAL_NETWORK_PERMISSION = 'android.permission.ACCESS_LOCAL_NETWORK'

const LOCAL_NETWORK_MIN_SDK = 37

const getSdkLevel = async (exec, serial) => {
  const result = await exec('adb', ['-s', serial, 'shell', 'getprop', 'ro.build.version.sdk'])

  const level = Number.parseInt(result.stdout.trim(), 10)

  return result.code === 0 && Number.isInteger(level) ? level : null
}

const parsePermissionState = (output, permission) => {
  const match = output.match(new RegExp(`${permission.replaceAll('.', '\\.')}: granted=(true|false)`))

  if (!match) {
    return 'not-requested'
  }

  return match[1] === 'true' ? 'granted' : 'denied'
}

const allowLocalNetwork = async (exec, serial, applicationId) => {
  const sdk = await getSdkLevel(exec, serial)

  if (sdk === null || sdk < LOCAL_NETWORK_MIN_SDK) {
    return { permission: LOCAL_NETWORK_PERMISSION, sdk, status: 'not-needed' }
  }

  const dump = await exec('adb', ['-s', serial, 'shell', 'dumpsys', 'package', applicationId])

  const state = dump.code === 0 ? parsePermissionState(dump.stdout, LOCAL_NETWORK_PERMISSION) : 'not-requested'

  if (state === 'granted') {
    return { permission: LOCAL_NETWORK_PERMISSION, sdk, status: 'already-granted' }
  }

  if (state === 'not-requested') {
    return { permission: LOCAL_NETWORK_PERMISSION, sdk, status: 'not-requested' }
  }

  const result = await exec('adb', ['-s', serial, 'shell', 'pm', 'grant', applicationId, LOCAL_NETWORK_PERMISSION])

  const output = `${result.stdout}${result.stderr}`.trim()

  if (result.code !== 0 || /Exception|Error/.test(output)) {
    return { error: output.split('\n')[0], permission: LOCAL_NETWORK_PERMISSION, sdk, status: 'failed' }
  }

  return { permission: LOCAL_NETWORK_PERMISSION, sdk, status: 'granted' }
}

const restartApp = async (exec, serial, applicationId) => {
  await exec('adb', ['-s', serial, 'shell', 'am', 'force-stop', applicationId])

  await launchApp(exec, serial, applicationId)
}

export {
  allowLocalNetwork,
  getDeviceKey,
  isAppInstalled,
  launchApp,
  listDevices,
  parseDevices,
  parseLauncherActivity,
  parsePermissionState,
  reversePorts,
  restartApp,
  selectDevice
}
