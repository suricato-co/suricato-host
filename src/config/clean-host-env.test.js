import path from 'node:path'

import { cleanHostEnv, cleanNodeOptions } from './clean-host-env.js'

const MINI_APP = path.join(path.sep, 'work', 'cart')

describe('cleanHostEnv', () => {
  it('drops the variables npm, pnpm and yarn set for the mini app scripts', () => {
    const env = cleanHostEnv({
      BERRY_BIN_FOLDER: '/tmp/xfs-1234',
      HOME: '/home/dev',
      INIT_CWD: MINI_APP,
      npm_config_user_agent: 'yarn/4.5.3 npm/? node/v24.19.0',
      npm_lifecycle_event: 'host',
      npm_package_name: '@acme/cart',
      PNPM_SCRIPT_SRC_DIR: MINI_APP,
      PROJECT_CWD: MINI_APP,
      SURICATO_HOST_HOME: '/cache'
    }, { miniAppDirectory: MINI_APP })

    expect(env).toEqual({ HOME: '/home/dev', SURICATO_HOST_HOME: '/cache' })
  })

  it('removes the mini app bins and the yarn shims from PATH', () => {
    const PATH = [
      '/tmp/xfs-1234',
      path.join(MINI_APP, 'node_modules', '.bin'),
      path.join(MINI_APP, 'node_modules', '.pnpm', 'node_modules', '.bin'),
      '/usr/local/bin',
      '/usr/bin'
    ].join(path.delimiter)

    const env = cleanHostEnv({ BERRY_BIN_FOLDER: '/tmp/xfs-1234', PATH }, { miniAppDirectory: MINI_APP })

    expect(env.PATH).toBe(['/usr/local/bin', '/usr/bin'].join(path.delimiter))
  })

  it('removes the mini app PnP loader from NODE_OPTIONS and keeps the rest', () => {
    const env = cleanHostEnv({
      NODE_OPTIONS: `--max-old-space-size=4096 --require ${MINI_APP}/.pnp.cjs --experimental-loader ${MINI_APP}/.pnp.loader.mjs`
    }, { miniAppDirectory: MINI_APP })

    expect(env.NODE_OPTIONS).toBe('--max-old-space-size=4096')
  })

  it('drops NODE_OPTIONS when only the PnP loader was there', () => {
    expect(cleanHostEnv({ NODE_OPTIONS: `-r ${MINI_APP}/.pnp.cjs` }, { miniAppDirectory: MINI_APP })).toEqual({})
  })
})

describe('cleanNodeOptions', () => {
  it('handles the --flag=value form and quoted paths', () => {
    expect(cleanNodeOptions('--require="/a/.pnp.cjs" --loader=/a/.pnp.loader.mjs --inspect')).toBe('--inspect')

    expect(cleanNodeOptions('--require ./tracing.js')).toBe('--require ./tracing.js')
  })
})
