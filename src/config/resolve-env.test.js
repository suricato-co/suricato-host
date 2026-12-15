import { mergeEnv, resolveEnv } from './resolve-env.js'

describe('resolveEnv', () => {
  it('merges base, tool and config, with the config winning', () => {
    const env = resolveEnv({
      base: { HOME: '/home/dev', SHARED: 'base' },
      env: { SHARED: 'config' },
      tool: { SHARED: 'tool', SURICATO_HOST: '1' }
    })

    expect(env).toEqual({ HOME: '/home/dev', SHARED: 'config', SURICATO_HOST: '1' })
  })

  it('works without config variables', () => {
    expect(resolveEnv({ base: { HOME: '/home/dev' } })).toEqual({ HOME: '/home/dev' })
  })
})

describe('mergeEnv', () => {
  it('turns values into strings and removes undefined ones', () => {
    expect(mergeEnv({ A: 'a', B: 'b' }, { B: undefined, PORT: 9001 })).toEqual({ A: 'a', PORT: '9001' })
  })
})
