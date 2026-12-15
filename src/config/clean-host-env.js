import path from 'node:path'

const PACKAGE_MANAGER_KEYS = [
  'BERRY_BIN_FOLDER',
  'INIT_CWD',
  'PNPM_PACKAGE_NAME',
  'PNPM_SCRIPT_SRC_DIR',
  'PROJECT_CWD',
  'YARN_WRAP_OUTPUT'
]

const PNP_PATTERN = /\.pnp\.(c?js|loader\.mjs)$/

const FLAGS_WITH_VALUE = ['--experimental-loader', '--import', '--loader', '--require', '-r']

const isPackageManagerKey = (key) => key.toLowerCase().startsWith('npm_') || PACKAGE_MANAGER_KEYS.includes(key)

const stripQuotes = (value) => value.replace(/^["']|["']$/g, '')

const cleanNodeOptions = (nodeOptions) => {
  const tokens = nodeOptions.split(/\s+/).filter(Boolean)

  const kept = []

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]

    const [flag, inlineValue] = token.split('=')

    if (FLAGS_WITH_VALUE.includes(flag) && inlineValue !== undefined && PNP_PATTERN.test(stripQuotes(inlineValue))) {
      continue
    }

    if (FLAGS_WITH_VALUE.includes(token) && PNP_PATTERN.test(stripQuotes(tokens[index + 1] ?? ''))) {
      index += 1

      continue
    }

    kept.push(token)
  }

  return kept.join(' ')
}

const isInside = (entry, directory) => {
  const relative = path.relative(directory, entry)

  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

const cleanPath = (value, { berryBinFolder, miniAppDirectory }) => value
  .split(path.delimiter)
  .filter((entry) => entry !== '' && entry !== berryBinFolder && !isInside(entry, miniAppDirectory))
  .join(path.delimiter)

const cleanHostEnv = (env, { miniAppDirectory }) => {
  const cleaned = Object.fromEntries(Object.entries(env).filter(([key]) => !isPackageManagerKey(key)))

  if (cleaned.NODE_OPTIONS !== undefined) {
    cleaned.NODE_OPTIONS = cleanNodeOptions(cleaned.NODE_OPTIONS)

    if (cleaned.NODE_OPTIONS === '') {
      delete cleaned.NODE_OPTIONS
    }
  }

  const pathKey = Object.keys(cleaned).find((key) => key.toUpperCase() === 'PATH')

  if (pathKey) {
    cleaned[pathKey] = cleanPath(cleaned[pathKey], { berryBinFolder: env.BERRY_BIN_FOLDER, miniAppDirectory })
  }

  return cleaned
}

export { cleanHostEnv, cleanNodeOptions }
