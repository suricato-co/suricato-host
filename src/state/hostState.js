import { createHash } from 'node:crypto'
import { statSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const STATE_VERSION = 1

const EMPTY_STATE = { lockfileHash: null, native: {}, version: STATE_VERSION }

const hasGitDirectory = (directory) => {
  try {
    return statSync(path.join(directory, '.git')).isDirectory()
  } catch {
    return false
  }
}

const getStateFile = ({ cacheRoot, directory }) => {
  if (hasGitDirectory(directory)) {
    return path.join(directory, '.git', 'suricato-host', 'state.json')
  }

  const key = createHash('sha256').update(path.resolve(directory)).digest('hex').slice(0, 16)

  return path.join(cacheRoot, 'local-state', `${key}.json`)
}

const readState = async (file) => {
  try {
    const state = JSON.parse(await readFile(file, 'utf-8'))

    return state.version === STATE_VERSION ? { ...EMPTY_STATE, ...state } : { ...EMPTY_STATE }
  } catch {
    return { ...EMPTY_STATE }
  }
}

const writeState = async (file, state) => {
  await mkdir(path.dirname(file), { recursive: true })

  await writeFile(file, `${JSON.stringify({ ...state, version: STATE_VERSION }, null, 2)}\n`)
}

const updateState = async (file, update) => {
  const next = update(await readState(file))

  await writeState(file, next)

  return next
}

export { getStateFile, readState, STATE_VERSION, updateState, writeState }
