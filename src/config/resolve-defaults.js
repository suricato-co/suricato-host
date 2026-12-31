import { existsSync } from 'node:fs'
import path from 'node:path'

import { DEFAULT_WARMUP_PATH } from '../flow/warm-up-bundle.js'
import { getInstallCommand, getRunCommand } from '../package-manager/default-commands.js'
import { detectPackageManager, readPackageJson } from '../package-manager/detect-package-manager.js'

const DEFAULT_NATIVE_PATHS = ['android', 'ios', 'package.json']

const DEFAULT_TIMEOUT = 120000

const stripScope = (name) => name.split('/').pop()

const resolveMiniApp = async (miniApp, directory) => {
  const packageManager = await detectPackageManager(directory)

  const packageJson = await readPackageJson(directory)

  return {
    directory,
    env: miniApp.env ?? {},
    liveReload: miniApp.liveReload ?? false,
    name: miniApp.name ?? (packageJson?.name ? stripScope(packageJson.name) : path.basename(directory)),
    packageManager,
    port: miniApp.port,
    start: miniApp.start ?? getRunCommand(packageManager, 'start'),
    startTimeout: miniApp.startTimeout ?? DEFAULT_TIMEOUT
  }
}

const resolveNativePaths = (nativePaths, directory) => {
  if (nativePaths) {
    return nativePaths
  }

  return DEFAULT_NATIVE_PATHS.filter((name) => existsSync(path.join(directory, name)))
}

const resolveHost = async (host, { directory, fileEnv = {}, ref }) => {
  const packageManager = await detectPackageManager(directory, host.packageManager)

  return {
    android: {
      applicationId: host.android?.applicationId ?? null,
      extraPorts: host.android?.extraPorts ?? [],
      run: host.android?.run ?? getRunCommand(packageManager, 'android')
    },
    directory,
    env: { ...fileEnv, ...host.env },
    install: host.install ?? getInstallCommand(packageManager),
    ios: {
      bundleId: host.ios?.bundleId ?? null,
      run: host.ios?.run ?? getRunCommand(packageManager, 'ios')
    },
    mode: host.mode ?? 'source',
    nativePaths: resolveNativePaths(host.nativePaths, directory),
    packageManager,
    port: host.port,
    ref,
    repository: host.repository,
    start: host.start ?? getRunCommand(packageManager, 'start'),
    startTimeout: host.startTimeout ?? DEFAULT_TIMEOUT,
    warmup: host.warmup === false ? null : (host.warmup ?? DEFAULT_WARMUP_PATH)
  }
}

export { DEFAULT_TIMEOUT, resolveHost, resolveMiniApp, stripScope }
