const isYarnBerry = (version) => Boolean(version) && Number.parseInt(version, 10) >= 2

const getInstallCommand = ({ name, version }) => {
  switch (name) {
    case 'bun':
      return 'bun install --frozen-lockfile'
    case 'npm':
      return 'npm ci'
    case 'pnpm':
      return 'pnpm install --frozen-lockfile'
    case 'yarn':
      return isYarnBerry(version) ? 'yarn install --immutable' : 'yarn install --frozen-lockfile'
    default:
      return `${name} install`
  }
}

const getRunCommand = ({ name }, script) => `${name} run ${script}`

export { getInstallCommand, getRunCommand }
