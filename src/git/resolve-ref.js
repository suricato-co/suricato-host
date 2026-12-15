import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { SHA_PATTERN } from './get-cache-directory.js'

const parseRemoteRefs = (output) => output
  .split('\n')
  .map((line) => line.trim().split(/\s+/)[1])
  .filter(Boolean)

const resolveRemoteRef = async ({ exec, ref, repository }) => {
  if (SHA_PATTERN.test(ref)) {
    return 'sha'
  }

  const result = await exec('git', ['ls-remote', '--heads', '--tags', repository, ref], { timeout: 60000 })

  if (result.code !== 0) {
    throw createCliError({
      details: [result.stderr.trim()].filter(Boolean),
      exitCode: EXIT_CODES.git,
      hint: 'Check the repository URL and that your git credentials can read it (try `git ls-remote <repository>`).',
      message: `Could not reach ${repository}.`
    })
  }

  const refs = parseRemoteRefs(result.stdout)

  if (refs.includes(`refs/tags/${ref}`)) {
    return 'tag'
  }

  if (refs.includes(`refs/heads/${ref}`)) {
    return 'branch'
  }

  throw createCliError({
    exitCode: EXIT_CODES.git,
    hint: 'host.ref must be an existing branch, tag or commit SHA of the host repository.',
    message: `Ref "${ref}" was not found in ${repository}.`
  })
}

const resolveLocalRef = async ({ directory, exec, ref }) => {
  if (SHA_PATTERN.test(ref)) {
    return 'sha'
  }

  const isTag = await exec('git', ['show-ref', '--verify', '--quiet', `refs/tags/${ref}`], { cwd: directory })

  if (isTag.code === 0) {
    return 'tag'
  }

  const isBranch = await exec('git', ['show-ref', '--verify', '--quiet', `refs/remotes/origin/${ref}`], { cwd: directory })

  if (isBranch.code === 0) {
    return 'branch'
  }

  throw createCliError({
    exitCode: EXIT_CODES.git,
    hint: 'Run once without --offline so the ref can be fetched.',
    message: `Ref "${ref}" is not in the cached clone.`
  })
}

export { parseRemoteRefs, resolveLocalRef, resolveRemoteRef }
