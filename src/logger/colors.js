const CODES = {
  blue: [34, 39],
  bold: [1, 22],
  cyan: [36, 39],
  dim: [2, 22],
  green: [32, 39],
  magenta: [35, 39],
  red: [31, 39],
  yellow: [33, 39]
}

const PREFIX_COLORS = ['magenta', 'blue', 'yellow', 'green']

const isColorEnabled = ({ env = process.env, stream = process.stdout } = {}) => {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') {
    return false
  }

  if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== '0') {
    return true
  }

  return Boolean(stream.isTTY)
}

const createPainter = (enabled, [open, close]) => (text) => {
  if (!enabled) {
    return String(text)
  }

  return `\u001b[${open}m${text}\u001b[${close}m`
}

const createColors = (enabled) => {
  const entries = Object.entries(CODES).map(([name, codes]) => [name, createPainter(enabled, codes)])

  return Object.fromEntries(entries)
}

export { createColors, isColorEnabled, PREFIX_COLORS }
