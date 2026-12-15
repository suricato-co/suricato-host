import os from 'node:os'
import path from 'node:path'

const SHA_PATTERN = /^[0-9a-f]{7,40}$/i

const stripGitSuffix = (name) => name.replace(/\.git$/, '')

const toSegments = (parts) => {
  const clean = parts.filter(Boolean).map(stripGitSuffix)

  return clean.length >= 2 ? clean.slice(-2) : ['_', ...clean]
}

const parseRepository = (repository) => {
  const scp = repository.match(/^[\w.-]+@([^:/]+):(.+)$/)

  if (scp) {
    const [owner, name] = toSegments(scp[2].split('/'))

    return { host: scp[1], name, owner }
  }

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(repository) && !repository.startsWith('file://')) {
    const url = new URL(repository)

    const [owner, name] = toSegments(url.pathname.split('/'))

    return { host: url.hostname, name, owner }
  }

  const localPath = repository.startsWith('file://') ? new URL(repository).pathname : path.resolve(repository)

  const [owner, name] = toSegments(localPath.split(/[\\/]/))

  return { host: 'local', name, owner }
}

const toRefSlug = (ref) => {
  if (SHA_PATTERN.test(ref)) {
    return ref.slice(0, 12).toLowerCase()
  }

  return ref.replace(/[\\/]/g, '__').replace(/[^\w.@-]/g, '_')
}

const getCacheRoot = (env = process.env) => env.SURICATO_HOST_HOME || path.join(os.homedir(), '.suricato-host')

const getCacheDirectory = ({ ref, repository, root }) => {
  const { host, name, owner } = parseRepository(repository)

  return path.join(root, host, owner, name, toRefSlug(ref))
}

export { getCacheDirectory, getCacheRoot, parseRepository, SHA_PATTERN, toRefSlug }
