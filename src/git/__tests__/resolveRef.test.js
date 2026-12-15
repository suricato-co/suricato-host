import { parseRemoteRefs, resolveRemoteRef } from '../resolveRef.js'

const createExec = (result) => () => Promise.resolve({ code: 0, stderr: '', stdout: '', ...result })

const LS_REMOTE = [
  'a1b2c3\trefs/heads/main',
  'd4e5f6\trefs/heads/feature/main',
  '0a0b0c\trefs/tags/v2.4.6'
].join('\n')

describe('parseRemoteRefs', () => {
  it('returns the ref names', () => {
    expect(parseRemoteRefs(LS_REMOTE)).toEqual(['refs/heads/main', 'refs/heads/feature/main', 'refs/tags/v2.4.6'])
  })
})

describe('resolveRemoteRef', () => {
  it('detects SHAs without touching the network', async () => {
    const exec = () => {
      throw new Error('should not run')
    }

    expect(await resolveRemoteRef({ exec, ref: 'a8284f9', repository: 'x' })).toBe('sha')
  })

  it('detects branches by their exact name', async () => {
    expect(await resolveRemoteRef({ exec: createExec({ stdout: LS_REMOTE }), ref: 'main', repository: 'x' })).toBe('branch')
  })

  it('detects tags', async () => {
    expect(await resolveRemoteRef({ exec: createExec({ stdout: LS_REMOTE }), ref: 'v2.4.6', repository: 'x' })).toBe('tag')
  })

  it('fails for a ref that does not exist', async () => {
    await expect(resolveRemoteRef({ exec: createExec({ stdout: LS_REMOTE }), ref: 'develop', repository: 'x' }))
      .rejects.toMatchObject({ exitCode: 3, message: 'Ref "develop" was not found in x.' })
  })

  it('fails with git output when the repository is unreachable', async () => {
    await expect(resolveRemoteRef({ exec: createExec({ code: 128, stderr: 'Permission denied (publickey).' }), ref: 'main', repository: 'x' }))
      .rejects.toMatchObject({ details: ['Permission denied (publickey).'], exitCode: 3 })
  })
})
