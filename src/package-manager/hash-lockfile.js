import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { findLockfile } from './detect-package-manager.js'

const hashLockfile = async (directory) => {
  const lockfile = findLockfile(directory)

  const file = lockfile ? lockfile.file : 'package.json'

  try {
    const content = await readFile(path.join(directory, file))

    return { file, hash: `sha256:${createHash('sha256').update(content).digest('hex')}` }
  } catch {
    return { file, hash: null }
  }
}

export { hashLockfile }
