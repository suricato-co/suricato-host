import { createCliError, EXIT_CODES } from '../cli/cli-error.js'
import { SCHEMA } from './schema.js'

const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)

const isPort = (value) => Number.isInteger(value) && value > 0 && value < 65536

const describe = (value) => {
  if (Array.isArray(value)) {
    return 'an array'
  }

  if (value === null) {
    return 'null'
  }

  if (typeof value === 'string') {
    return `"${value}"`
  }

  if (['boolean', 'number', 'undefined'].includes(typeof value)) {
    return String(value)
  }

  return /^[aeiou]/.test(typeof value) ? `an ${typeof value}` : `a ${typeof value}`
}

const distance = (left, right) => {
  const previous = Array.from({ length: right.length + 1 }, (_value, index) => index)

  for (let row = 1; row <= left.length; row += 1) {
    let diagonal = previous[0]

    previous[0] = row

    for (let column = 1; column <= right.length; column += 1) {
      const above = previous[column]

      const cost = left[row - 1].toLowerCase() === right[column - 1].toLowerCase() ? 0 : 1

      previous[column] = Math.min(previous[column] + 1, previous[column - 1] + 1, diagonal + cost)

      diagonal = above
    }
  }

  return previous[right.length]
}

const suggest = (name, candidates) => {
  const [best] = candidates
    .map((candidate) => ({ candidate, score: distance(name, candidate) }))
    .sort((left, right) => left.score - right.score)

  return best && best.score <= Math.max(2, Math.floor(name.length / 3)) ? best.candidate : null
}

const checkValue = (rule, value, at) => {
  switch (rule.type) {
    case 'boolean':
      return typeof value === 'boolean' ? [] : [`${at} must be true or false, got ${describe(value)}`]
    case 'env':
      return isPlainObject(value) ? [] : [`${at} must be an object of variables, like { LOCAL_REMOTES: 'cart' }, got ${describe(value)}`]
    case 'enum':
      return rule.values.includes(value) ? [] : [`${at} must be one of ${rule.values.map((item) => `"${item}"`).join(', ')}, got ${describe(value)}`]
    case 'port':
      return isPort(value) ? [] : [`${at} must be a port number between 1 and 65535, got ${describe(value)}`]
    case 'ports':
      return Array.isArray(value) && value.every(isPort) ? [] : [`${at} must be an array of port numbers, got ${describe(value)}`]
    case 'string':
      return typeof value === 'string' && value.trim() !== '' ? [] : [`${at} must be a non-empty string, got ${describe(value)}`]
    case 'strings':
      return Array.isArray(value) && value.every((item) => typeof item === 'string' && item !== '') ? [] : [`${at} must be an array of strings, got ${describe(value)}`]
    case 'warmup':
      return value === false || (typeof value === 'string' && value.trim() !== '') ? [] : [`${at} must be a path like "/index.bundle?platform={platform}" or false, got ${describe(value)}`]
    case 'timeout':
      return Number.isInteger(value) && value > 0 ? [] : [`${at} must be a positive number of milliseconds, got ${describe(value)}`]
    default:
      return []
  }
}

const checkObject = (fields, value, at) => {
  if (!isPlainObject(value)) {
    return [`${at || 'The config'} must be an object, got ${describe(value)}`]
  }

  const names = Object.keys(fields)

  const unknown = Object.keys(value)
    .filter((key) => !names.includes(key))
    .map((key) => {
      const suggestion = suggest(key, names)

      return `${at ? `${at}.` : ''}${key} is not a known field${suggestion ? ` (did you mean "${suggestion}"?)` : ''}`
    })

  const known = names.flatMap((name) => {
    const rule = fields[name]

    const path = at ? `${at}.${name}` : name

    if (value[name] === undefined) {
      return rule.required ? [`${path} is required`] : []
    }

    if (rule.type === 'object') {
      return checkObject(rule.fields, value[name], path)
    }

    return checkValue(rule, value[name], path)
  })

  return [...unknown, ...known]
}

const collectProblems = (config) => {
  const problems = checkObject(SCHEMA, config, '')

  if (problems.length === 0 && config.host.port === config.miniApp.port) {
    problems.push(`host.port and miniApp.port must be different (both are ${config.host.port})`)
  }

  return problems
}

const validateConfig = (config, file) => {
  const problems = collectProblems(config)

  if (problems.length > 0) {
    throw createCliError({
      details: problems,
      exitCode: EXIT_CODES.config,
      hint: 'Fix the fields above. Every field is described at https://github.com/suricato-co/suricato-host#configuration',
      message: `Invalid config${file ? ` in ${file}` : ''}:`
    })
  }

  return config
}

export { collectProblems, suggest, validateConfig }
