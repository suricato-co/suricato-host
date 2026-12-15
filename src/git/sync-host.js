import { existsSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { resolveLocalRef, resolveRemoteRef } from './resolve-ref.js'

const GIT_CONFIG = ['-c', 'advice.detachedHead=false']

const runGit = async (exec, args, { cwd, message }) => {
  const result = await exec('git', [...GIT_CONFIG, ...args], { cwd })

  if (result.code !== 0) {
    throw createCliError({
      details: [result.stderr.trim()].filter(Boolean),
      exitCode: EXIT_CODES.git,
      message
    })
  }

  return result.stdout.trim()
}

const isCloned = (directory) => existsSync(path.join(directory, '.git'))

const assertClean = async (exec, directory) => {
  const status = await runGit(exec, ['status', '--porcelain', '--untracked-files=no'], {
    cwd: directory,
    message: `Could not read the status of ${directory}.`
  })

  if (status !== '') {
    throw createCliError({
      details: status.split('\n').slice(0, 10),
      exitCode: EXIT_CODES.git,
      hint: 'The cached clone is disposable: run `suricato-host clean` to start fresh, or use --host-path to work on a host copy of your own.',
      message: `The cached host clone has local changes (${directory}).`
    })
  }
}

const clone = async ({ directory, exec, repository }) => {
  await mkdir(path.dirname(directory), { recursive: true })

  try {
    await runGit(exec, ['clone', '--filter=blob:none', '--no-checkout', repository, directory], {
      message: `Could not clone ${repository}.`
    })
  } catch (error) {
    await rm(directory, { force: true, recursive: true })

    throw Object.assign(error, {
      hint: 'Check the repository URL and that your git credentials can read it (try `git ls-remote <repository>`).'
    })
  }
}

const hasCommit = async (exec, directory, sha) => {
  const result = await exec('git', ['cat-file', '-e', `${sha}^{commit}`], { cwd: directory })

  return result.code === 0
}

const checkoutRef = async ({ directory, exec, fresh, offline, ref, refType }) => {
  const checkout = (target) => runGit(exec, ['checkout', '--detach', '--force', target], {
    cwd: directory,
    message: `Could not check out ${ref}.`
  })

  if (refType === 'branch') {
    if (!fresh && !offline) {
      await runGit(exec, ['fetch', '--prune', '--tags', 'origin'], { cwd: directory, message: 'Could not fetch the host repository.' })
    }

    await checkout(`refs/remotes/origin/${ref}`)

    return
  }

  if (refType === 'tag') {
    const hasTag = await exec('git', ['show-ref', '--verify', '--quiet', `refs/tags/${ref}`], { cwd: directory })

    if (hasTag.code !== 0 && !offline) {
      await runGit(exec, ['fetch', 'origin', `refs/tags/${ref}:refs/tags/${ref}`], {
        cwd: directory,
        message: `Could not fetch tag ${ref}.`
      })
    }

    await checkout(`refs/tags/${ref}`)

    return
  }

  if (!(await hasCommit(exec, directory, ref))) {
    if (offline) {
      throw createCliError({
        exitCode: EXIT_CODES.git,
        hint: 'Run once without --offline so the commit can be fetched.',
        message: `Commit ${ref} is not in the cached clone.`
      })
    }

    await runGit(exec, ['fetch', 'origin', ref], { cwd: directory, message: `Could not fetch commit ${ref}.` })
  }

  await checkout(ref)
}

const syncHost = async ({ directory, exec, offline = false, ref, repository }) => {
  const fresh = !isCloned(directory)

  if (fresh && offline) {
    throw createCliError({
      exitCode: EXIT_CODES.git,
      hint: 'Run once without --offline to clone the host.',
      message: `There is no cached clone of ${repository} at ${ref} yet.`
    })
  }

  if (fresh) {
    await clone({ directory, exec, repository })
  } else {
    await assertClean(exec, directory)
  }

  const refType = offline ? await resolveLocalRef({ directory, exec, ref }) : await resolveRemoteRef({ exec, ref, repository })

  const before = fresh ? null : await runGit(exec, ['rev-parse', 'HEAD'], { cwd: directory, message: 'Could not read HEAD.' })

  await checkoutRef({ directory, exec, fresh, offline, ref, refType })

  const commit = await runGit(exec, ['rev-parse', 'HEAD'], { cwd: directory, message: 'Could not read HEAD.' })

  return { changed: before !== commit, commit, fresh, refType }
}

const readHostCommit = async (exec, directory) => {
  const result = await exec('git', ['rev-parse', 'HEAD'], { cwd: directory })

  return result.code === 0 ? result.stdout.trim() : null
}

export { isCloned, readHostCommit, syncHost }
