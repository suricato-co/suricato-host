import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describeEnvFile, loadEnvFile } from './load-env-file.js'

const createDirectory = (content) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'suricato-env-file-'))

  writeFileSync(path.join(directory, '.env.host'), content)

  return directory
}

describe('loadEnvFile', () => {
  it('reads the variables from a path relative to the mini app', async () => {
    const cwd = createDirectory('# host only\nAPI_URL=https://api.acme.com\nexport API_KEY="a b=c"\nEMPTY=\n')

    expect(await loadEnvFile({ cwd, envFile: '.env.host' })).toEqual({
      API_KEY: 'a b=c',
      API_URL: 'https://api.acme.com',
      EMPTY: ''
    })
  })

  it('accepts an absolute path', async () => {
    const directory = createDirectory('API_URL=x\n')

    expect(await loadEnvFile({ cwd: tmpdir(), envFile: path.join(directory, '.env.host') })).toEqual({ API_URL: 'x' })
  })

  it('returns no variables when the config has no file', async () => {
    expect(await loadEnvFile({ cwd: tmpdir(), envFile: undefined })).toEqual({})
  })

  it('throws a config error when the file does not exist', async () => {
    const cwd = createDirectory('')

    await expect(loadEnvFile({ cwd, envFile: '.env.missing' })).rejects.toEqual(expect.objectContaining({
      exitCode: 1,
      message: `host.envFile does not exist: ${path.join(cwd, '.env.missing')}`
    }))
  })

  it('throws a config error when the path is not a file', async () => {
    const cwd = createDirectory('')

    mkdirSync(path.join(cwd, 'env'))

    await expect(loadEnvFile({ cwd, envFile: 'env' })).rejects.toEqual(expect.objectContaining({
      exitCode: 1,
      message: expect.stringContaining('Could not read host.envFile')
    }))
  })
})

describe('describeEnvFile', () => {
  it('shows how many variables there are and never their values', () => {
    expect(describeEnvFile({ envFile: '.env.host', variables: { API_KEY: 'secret' } })).toBe('.env.host (1 variable)')

    expect(describeEnvFile({ envFile: '.env.host', variables: { API_KEY: 'secret', API_URL: 'x' } })).toBe('.env.host (2 variables)')
  })
})
