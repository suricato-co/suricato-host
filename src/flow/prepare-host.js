import { existsSync } from 'node:fs'
import path from 'node:path'

import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { cleanHostEnv } from '../config/clean-host-env.js'
import { describeEnvFile, loadEnvFile } from '../config/load-env-file.js'
import { resolveHost } from '../config/resolve-defaults.js'
import { resolveEnv } from '../config/resolve-env.js'
import { getCacheDirectory, getCacheRoot } from '../git/get-cache-directory.js'
import { readHostCommit, syncHost } from '../git/sync-host.js'
import { readPackageJson } from '../package-manager/detect-package-manager.js'
import { hashLockfile } from '../package-manager/hash-lockfile.js'
import { runCommand } from '../processes/run-command.js'
import { getStateFile, readState, updateState } from '../state/host-state.js'

const shortCommit = (commit) => (commit ? commit.slice(0, 7) : 'local')

const resolveHostDirectory = ({ config, cwd, env, flags }) => {
  const ref = flags.ref ?? config.host.ref

  const cacheRoot = getCacheRoot(env)

  if (flags.hostPath) {
    const directory = path.resolve(cwd, flags.hostPath)

    if (!existsSync(directory)) {
      throw createCliError({
        exitCode: EXIT_CODES.config,
        message: `--host-path does not exist: ${directory}`
      })
    }

    return { cacheRoot, directory, isLocal: true, ref }
  }

  return {
    cacheRoot,
    directory: getCacheDirectory({ ref, repository: config.host.repository, root: cacheRoot }),
    isLocal: false,
    ref
  }
}

const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'workspaces']

const hasInstalledDependencies = (directory) => ['node_modules', '.pnp.cjs'].some((name) => existsSync(path.join(directory, name)))

const declaresDependencies = (packageJson) => DEPENDENCY_FIELDS.some((field) => {
  const value = packageJson?.[field]

  return Array.isArray(value) ? value.length > 0 : Object.keys(value ?? {}).length > 0
})

const getInstallReason = ({ current, directory, packageJson, state }) => {
  if (!state.lockfileHash) {
    return 'first install'
  }

  if (declaresDependencies(packageJson) && !hasInstalledDependencies(directory)) {
    return 'node_modules is missing'
  }

  return state.lockfileHash !== current.hash ? `${current.file} changed` : null
}

const installDependencies = async ({ cwd, env, fileEnv, flags, host, lifecycle, logger, stateFile }) => {
  const current = await hashLockfile(host.directory)

  const state = await readState(stateFile)

  const packageJson = await readPackageJson(host.directory)

  const reason = getInstallReason({ current, directory: host.directory, packageJson, state })

  if (flags.noInstall || !reason) {
    return { installed: false, reason: flags.noInstall ? 'skipped (--no-install)' : 'up to date' }
  }

  logger.info(`  ${reason}`)

  logger.info(logger.colors.dim(`  $ ${host.install}`))

  const installEnv = resolveEnv({ base: cleanHostEnv(env, { miniAppDirectory: cwd }), env: fileEnv })

  const result = await runCommand(host.install, { cwd: host.directory, env: installEnv })

  if (lifecycle.isStopping()) {
    return { installed: false, reason: 'stopped' }
  }

  if (result.code !== 0) {
    throw createCliError({
      exitCode: EXIT_CODES.command,
      hint: 'Fix the install error above, or set host.install in the config.',
      message: `"${host.install}" failed with exit code ${result.code}.`
    })
  }

  await updateState(stateFile, (previous) => ({ ...previous, lockfileHash: current.hash }))

  return { installed: true, reason }
}

const syncLabel = ({ isLocal, ref, repository, result }) => {
  if (isLocal) {
    return 'using the local copy (--host-path)'
  }

  if (result.fresh) {
    return `cloned ${repository} at ${ref} (${shortCommit(result.commit)})`
  }

  return result.changed ? `updated to ${shortCommit(result.commit)}` : `already at ${shortCommit(result.commit)}`
}

const prepareHost = async ({ config, cwd, env, exec, flags, lifecycle, logger, nextStep }) => {
  const location = resolveHostDirectory({ config, cwd, env, flags })

  const { envFile } = config.host

  const fileEnv = await loadEnvFile({ cwd, envFile })

  const hostName = path.basename(config.host.repository).replace(/\.git$/, '')

  nextStep(`Syncing host ${logger.colors.bold(`${hostName}@${location.ref}`)}`)

  const result = location.isLocal
    ? { commit: await readHostCommit(exec, location.directory) }
    : await syncHost({ directory: location.directory, exec, offline: flags.offline, ref: location.ref, repository: config.host.repository })

  logger.info(`  ${syncLabel({ isLocal: location.isLocal, ref: location.ref, repository: config.host.repository, result })}`)

  logger.debug(`  host directory: ${location.directory}`)

  if (envFile) {
    logger.info(`  host env from ${describeEnvFile({ envFile, variables: fileEnv })}`)
  }

  const host = await resolveHost(config.host, { directory: location.directory, fileEnv, ref: location.ref })

  const stateFile = getStateFile({ cacheRoot: location.cacheRoot, directory: location.directory })

  nextStep('Installing host dependencies')

  const install = await installDependencies({ cwd, env, fileEnv, flags, host, lifecycle, logger, stateFile })

  if (!install.installed) {
    logger.info(`  ${install.reason}`)
  }

  return { commit: result.commit, host, stateFile }
}

export { getInstallReason, prepareHost, resolveHostDirectory }
