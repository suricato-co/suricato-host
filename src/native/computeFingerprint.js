import { createHash } from 'node:crypto'
import { lstat, readdir, readFile, readlink } from 'node:fs/promises'
import path from 'node:path'

const IGNORED_DIRECTORIES = ['.cxx', '.gradle', '.idea', 'build', 'DerivedData', 'node_modules', 'Pods', 'xcuserdata']

const IGNORED_FILES = ['.DS_Store', 'local.properties']

const isIgnoredFile = (name) => IGNORED_FILES.includes(name) || name.endsWith('.iml')

const toPosix = (relative) => relative.split(path.sep).join('/')

const collectFiles = async (root, relative) => {
  const absolute = path.join(root, relative)

  let stats

  try {
    stats = await lstat(absolute)
  } catch {
    return [{ kind: 'missing', relative }]
  }

  if (stats.isSymbolicLink()) {
    return [{ kind: 'link', relative, target: await readlink(absolute) }]
  }

  if (stats.isFile()) {
    return [{ kind: 'file', relative }]
  }

  if (!stats.isDirectory()) {
    return []
  }

  const entries = await readdir(absolute, { withFileTypes: true })

  const visible = entries
    .filter((entry) => !(entry.isDirectory() && IGNORED_DIRECTORIES.includes(entry.name)))
    .filter((entry) => !(entry.isFile() && isIgnoredFile(entry.name)))
    .sort((left, right) => (left.name < right.name ? -1 : 1))

  const nested = await Promise.all(visible.map((entry) => collectFiles(root, path.join(relative, entry.name))))

  return nested.flat()
}

const computeFingerprint = async ({ directory, paths }) => {
  const hash = createHash('sha256')

  const groups = await Promise.all([...paths].sort().map((relative) => collectFiles(directory, path.normalize(relative))))

  for (const item of groups.flat()) {
    const name = toPosix(item.relative)

    if (item.kind === 'missing') {
      hash.update(`${name}:missing\n`)
    } else if (item.kind === 'link') {
      hash.update(`${name}:link:${item.target}\n`)
    } else {
      hash.update(`${name}:file\n`)

      hash.update(await readFile(path.join(directory, item.relative)))

      hash.update('\n')
    }
  }

  return `sha256:${hash.digest('hex')}`
}

export { computeFingerprint, IGNORED_DIRECTORIES }
