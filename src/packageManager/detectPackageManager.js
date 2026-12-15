import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const PACKAGE_MANAGERS = ['bun', 'npm', 'pnpm', 'yarn']

const LOCKFILES = [
  { file: 'pnpm-lock.yaml', packageManager: 'pnpm' },
  { file: 'yarn.lock', packageManager: 'yarn' },
  { file: 'bun.lock', packageManager: 'bun' },
  { file: 'bun.lockb', packageManager: 'bun' },
  { file: 'package-lock.json', packageManager: 'npm' }
]

const readPackageJson = async (directory) => {
  try {
    return JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf-8'))
  } catch {
    return null
  }
}

const parsePackageManagerField = (field) => {
  if (typeof field !== 'string') {
    return null
  }

  const [name, version = null] = field.split('@')

  return PACKAGE_MANAGERS.includes(name) ? { name, version } : null
}

const findLockfile = (directory) => LOCKFILES.find(({ file }) => existsSync(path.join(directory, file))) ?? null

const detectPackageManager = async (directory, explicit) => {
  const packageJson = await readPackageJson(directory)

  const field = parsePackageManagerField(packageJson?.packageManager)

  if (explicit) {
    return { name: explicit, source: 'config', version: field?.name === explicit ? field.version : null }
  }

  if (field) {
    return { ...field, source: 'packageManager' }
  }

  const lockfile = findLockfile(directory)

  if (lockfile) {
    return { name: lockfile.packageManager, source: lockfile.file, version: null }
  }

  return { name: 'npm', source: 'default', version: null }
}

export { detectPackageManager, findLockfile, LOCKFILES, PACKAGE_MANAGERS, readPackageJson }
