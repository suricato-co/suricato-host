import { mergeEnv, resolveEnv } from './resolve-env.js'

describe('resolveEnv', () => {
  it('merges base, tool and config, with the config winning', () => {
    const env = resolveEnv({
      at: 'host.env',
      base: { HOME: '/home/dev', SHARED: 'base' },
      context: {},
      env: { SHARED: 'config' },
      tool: { SHARED: 'tool', SURICATO_HOST: '1' }
    })

    expect(env).toEqual({ HOME: '/home/dev', SHARED: 'config', SURICATO_HOST: '1' })
  })

  it('calls a function with the context', () => {
    const env = resolveEnv({
      at: 'host.env',
      base: {},
      context: { miniApp: { name: 'home' } },
      env: ({ miniApp }) => ({ SURICATO_LOCAL_REMOTES: miniApp.name })
    })

    expect(env).toEqual({ SURICATO_LOCAL_REMOTES: 'home' })
  })

  it('rejects a function that does not return an object', () => {
    expect(() => resolveEnv({ at: 'host.env', base: {}, context: {}, env: () => 'nope' })).toThrow('host.env must return an object.')
  })
})

describe('mergeEnv', () => {
  it('turns values into strings and removes undefined ones', () => {
    expect(mergeEnv({ A: 'a', B: 'b' }, { B: undefined, PORT: 9001 })).toEqual({ A: 'a', PORT: '9001' })
  })
})
