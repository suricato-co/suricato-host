import { PACKAGE_MANAGERS } from '../package-manager/detect-package-manager.js'

const SCHEMA = {
  host: {
    fields: {
      android: {
        fields: {
          applicationId: { type: 'string' },
          extraPorts: { type: 'ports' },
          run: { type: 'string' }
        },
        type: 'object'
      },
      env: { type: 'env' },
      envFile: { type: 'string' },
      install: { type: 'string' },
      ios: {
        fields: {
          bundleId: { type: 'string' },
          run: { type: 'string' }
        },
        type: 'object'
      },
      mode: { type: 'enum', values: ['source'] },
      nativePaths: { type: 'strings' },
      packageManager: { type: 'enum', values: PACKAGE_MANAGERS },
      port: { required: true, type: 'port' },
      ref: { required: true, type: 'string' },
      repository: { required: true, type: 'string' },
      start: { type: 'string' },
      startTimeout: { type: 'timeout' },
      warmup: { type: 'warmup' }
    },
    required: true,
    type: 'object'
  },
  miniApp: {
    fields: {
      env: { type: 'env' },
      liveReload: { type: 'boolean' },
      name: { type: 'string' },
      port: { required: true, type: 'port' },
      start: { type: 'string' },
      startTimeout: { type: 'timeout' }
    },
    required: true,
    type: 'object'
  }
}

export { SCHEMA }
