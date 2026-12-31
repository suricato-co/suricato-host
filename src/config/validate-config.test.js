import { collectProblems, suggest, validateConfig } from './validate-config.js'

const createConfig = (overrides = {}) => ({
  host: {
    port: 8081,
    ref: 'main',
    repository: 'git@github.com:acme/host.git',
    ...overrides.host
  },
  miniApp: {
    port: 9001,
    ...overrides.miniApp
  }
})

describe('validateConfig', () => {
  it('accepts the smallest valid config', () => {
    expect(collectProblems(createConfig())).toEqual([])
  })

  it('accepts every optional field', () => {
    const config = createConfig({
      host: {
        android: { applicationId: 'com.acme', extraPorts: [9002], run: 'pnpm android' },
        env: { LOCAL_REMOTES: 'cart' },
        envFile: '.env.host',
        install: 'pnpm install',
        ios: { bundleId: 'com.acme', run: 'pnpm ios' },
        mode: 'source',
        nativePaths: ['android'],
        packageManager: 'pnpm',
        start: 'pnpm dev',
        startTimeout: 60000,
        warmup: false
      },
      miniApp: { env: { A: '1' }, liveReload: true, name: 'cart', start: 'pnpm start', startTimeout: 1000 }
    })

    expect(collectProblems(config)).toEqual([])
  })

  it('lists every missing required field', () => {
    expect(collectProblems({ host: {}, miniApp: {} })).toEqual([
      'host.port is required',
      'host.ref is required',
      'host.repository is required',
      'miniApp.port is required'
    ])
  })

  it('explains wrong types with the value it got', () => {
    const problems = collectProblems(createConfig({
      host: { android: { extraPorts: ['9002'] }, mode: 'prebuilt', port: '8081', warmup: true },
      miniApp: { env: 'A=1', liveReload: 'yes' }
    }))

    expect(problems).toEqual([
      'host.android.extraPorts must be an array of port numbers, got an array',
      'host.mode must be one of "source", got "prebuilt"',
      'host.port must be a port number between 1 and 65535, got "8081"',
      'host.warmup must be a path like "/index.bundle?platform={platform}" or false, got true',
      'miniApp.env must be an object of variables, like { LOCAL_REMOTES: \'cart\' }, got "A=1"',
      'miniApp.liveReload must be true or false, got "yes"'
    ])
  })

  it('flags unknown fields and suggests the closest name', () => {
    const problems = collectProblems({ ...createConfig(), miniapp: {} })

    expect(problems).toEqual(['miniapp is not a known field (did you mean "miniApp"?)'])
  })

  it('rejects the same port for host and mini app', () => {
    expect(collectProblems(createConfig({ miniApp: { port: 8081 } }))).toEqual([
      'host.port and miniApp.port must be different (both are 8081)'
    ])
  })

  it('rejects a config that is not an object', () => {
    expect(collectProblems(undefined)).toEqual(['The config must be an object, got undefined'])
  })

  it('throws a config error with the problems as details', () => {
    expect(() => validateConfig({ host: {}, miniApp: { port: 1 } }, 'suricato-host.config.mjs')).toThrow(expect.objectContaining({
      details: expect.arrayContaining(['host.ref is required']),
      exitCode: 1,
      message: 'Invalid config in suricato-host.config.mjs:'
    }))
  })
})

describe('suggest', () => {
  it('finds a close name and ignores a far one', () => {
    expect(suggest('prot', ['ref', 'repository', 'port'])).toBe('port')

    expect(suggest('repositry', ['ref', 'repository'])).toBe('repository')

    expect(suggest('banana', ['ref', 'repository'])).toBeNull()
  })
})
