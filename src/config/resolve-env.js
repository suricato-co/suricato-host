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

const resolveEnv = ({ base = process.env, env = {}, tool = {} }) => mergeEnv(base, tool, env)

export { mergeEnv, resolveEnv }
