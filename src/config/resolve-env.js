import { createCliError, EXIT_CODES } from '../cli/cli-error.js'

const evaluateEnv = (env, context, at) => {
  if (typeof env !== 'function') {
    return env ?? {}
  }

  const result = env(context)

  if (typeof result !== 'object' || result === null || Array.isArray(result)) {
    throw createCliError({
      exitCode: EXIT_CODES.config,
      message: `${at} must return an object.`
    })
  }

  return result
}

const mergeEnv = (...layers) => {
  const merged = {}

  layers.forEach((layer) => {
    Object.entries(layer).forEach(([name, value]) => {
      if (value === undefined) {
        delete merged[name]

        return
      }

      merged[name] = String(value)
    })
  })

  return merged
}

const resolveEnv = ({ at, base = process.env, context, env, tool = {} }) => mergeEnv(base, tool, evaluateEnv(env, context, at))

export { mergeEnv, resolveEnv }
