import { createCliError, EXIT_CODES } from '../../cli/cli-error.js'
import { NOT_FOUND_CODE } from '../../processes/exec.js'

const XCODE_HINT = 'Install Xcode, open it once, and run `sudo xcode-select -s /Applications/Xcode.app`.'

const assertMac = () => {
  if (process.platform !== 'darwin') {
    throw createCliError({
      exitCode: EXIT_CODES.environment,
      message: 'iOS needs macOS with Xcode.'
    })
  }
}

const simctl = async (exec, args, message) => {
  const result = await exec('xcrun', ['simctl', ...args])

  if (result.code === NOT_FOUND_CODE || (result.code !== 0 && /unable to find utility "simctl"/.test(result.stderr))) {
    throw createCliError({ exitCode: EXIT_CODES.environment, hint: XCODE_HINT, message: '`xcrun simctl` is not available.' })
  }

  if (result.code !== 0 && message) {
    throw createCliError({
      details: [result.stderr.trim()].filter(Boolean),
      exitCode: EXIT_CODES.environment,
      message
    })
  }

  return result
}

const parseSimulators = (output) => {
  const { devices = {} } = JSON.parse(output)

  return Object.entries(devices).flatMap(([runtime, list]) => list
    .filter(({ state }) => state === 'Booted')
    .map(({ name, udid }) => ({ name, runtime: runtime.split('.').pop(), udid })))
}

const listSimulators = async (exec) => {
  assertMac()

  const result = await simctl(exec, ['list', 'devices', 'booted', '-j'], 'Could not list iOS simulators.')

  return parseSimulators(result.stdout)
}

const selectSimulator = (simulators, requested) => {
  if (requested) {
    const match = simulators.find(({ udid }) => udid === requested)

    if (!match) {
      throw createCliError({
        details: simulators.map(({ name, udid }) => `booted: ${udid} (${name})`),
        exitCode: EXIT_CODES.environment,
        message: `iOS simulator "${requested}" is not booted.`
      })
    }

    return match.udid
  }

  if (simulators.length === 0) {
    throw createCliError({
      exitCode: EXIT_CODES.environment,
      hint: 'Boot one with `open -a Simulator` or `xcrun simctl boot "<device name>"`.',
      message: 'No iOS simulator is booted.'
    })
  }

  if (simulators.length > 1) {
    throw createCliError({
      details: simulators.map(({ name, udid }) => `${udid} (${name})`),
      exitCode: EXIT_CODES.environment,
      hint: 'Pick one with --device <udid>.',
      message: 'More than one iOS simulator is booted.'
    })
  }

  return simulators[0].udid
}

const isAppInstalled = async (exec, udid, bundleId) => {
  const result = await simctl(exec, ['get_app_container', udid, bundleId])

  return result.code === 0
}

const launchApp = async (exec, udid, bundleId) => {
  await simctl(exec, ['launch', udid, bundleId], `Could not open ${bundleId} on ${udid}.`)
}

export { isAppInstalled, launchApp, listSimulators, parseSimulators, selectSimulator }
