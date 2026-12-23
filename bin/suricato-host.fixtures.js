import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BIN = fileURLToPath(new URL('./suricato-host.js', import.meta.url))

const GIT_IDENTITY = ['-c', 'user.email=test@example.com', '-c', 'user.name=Test']

const createServerScript = (envLog) => `import { appendFileSync } from 'node:fs'
import http from 'node:http'

const port = Number(process.argv[2])

appendFileSync(${JSON.stringify(envLog)}, process.env.FAKE_LABEL + ' ' + process.env.HOST_SECRET + '\\n')

http.createServer((request, response) => response.end(String(process.env.FAKE_LABEL))).listen(port, () => {
  process.stdout.write('listening on ' + port + '\\n')
})
`

const write = (file, content) => {
  mkdirSync(path.dirname(file), { recursive: true })

  writeFileSync(file, content)
}

const git = (cwd, args) => {
  const result = spawnSync('git', [...GIT_IDENTITY, ...args], { cwd, encoding: 'utf-8' })

  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`)
  }

  return result.stdout.trim()
}

const getFreePort = () => new Promise((resolve) => {
  const server = net.createServer()

  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address()

    server.close(() => resolve(port))
  })
})

const createWorkspace = async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'suricato-host-it-'))

  const hostPort = await getFreePort()

  const miniAppPort = await getFreePort()

  const hostSource = path.join(root, 'host-source')

  const repository = path.join(root, 'host.git')

  const miniApp = path.join(root, 'mini-app')

  const binDirectory = path.join(root, 'bin')

  const configFile = path.join(miniApp, 'suricato-host.config.mjs')

  const envLog = path.join(root, 'env.log')

  write(path.join(hostSource, 'server.js'), createServerScript(envLog))

  write(path.join(hostSource, 'build.js'), `import { appendFileSync } from 'node:fs'

appendFileSync(${JSON.stringify(path.join(root, 'builds.log'))}, process.env.ANDROID_SERIAL + ' ' + process.env.LOCAL_REMOTE + '\\n')

appendFileSync(${JSON.stringify(envLog)}, 'run ' + process.env.HOST_SECRET + '\\n')
`)

  write(path.join(hostSource, 'install.js'), `import { appendFileSync, mkdirSync } from 'node:fs'

appendFileSync(${JSON.stringify(path.join(root, 'installs.log'))}, 'install\\n')

appendFileSync(${JSON.stringify(envLog)}, 'install ' + process.env.HOST_SECRET + '\\n')

mkdirSync('node_modules', { recursive: true })
`)

  write(path.join(hostSource, '.gitignore'), 'node_modules/\n')

  write(path.join(hostSource, 'android', 'app', 'build.gradle'), 'applicationId "com.acme.host"\n')

  write(path.join(hostSource, 'package-lock.json'), '{"lockfileVersion":3}\n')

  write(path.join(hostSource, 'package.json'), `${JSON.stringify({
    name: 'fake-host',
    scripts: {
      android: 'node build.js',
      start: `node server.js ${hostPort}`
    },
    type: 'module'
  }, null, 2)}\n`)

  git(hostSource, ['init', '-q', '-b', 'main'])

  git(hostSource, ['add', '-A'])

  git(hostSource, ['commit', '-qm', 'init'])

  git(root, ['clone', '-q', '--bare', hostSource, repository])

  write(path.join(miniApp, 'server.js'), createServerScript(envLog))

  write(path.join(miniApp, 'package.json'), `${JSON.stringify({
    name: '@acme/cart',
    scripts: { start: `node server.js ${miniAppPort}` },
    type: 'module'
  }, null, 2)}\n`)

  write(configFile, `export default {
  host: {
    android: { applicationId: 'com.acme.host' },
    env: { FAKE_LABEL: 'host', LOCAL_REMOTE: 'cart' },
    install: 'node install.js',
    nativePaths: ['android', 'package.json'],
    port: ${hostPort},
    ref: 'main',
    repository: ${JSON.stringify(repository)},
    startTimeout: 15000
  },
  miniApp: {
    env: { FAKE_LABEL: 'mini-app' },
    port: ${miniAppPort},
    startTimeout: 15000
  }
}
`)

  write(path.join(binDirectory, 'adb'), `#!/bin/sh
echo "$@" >> "${path.join(root, 'adb.log')}"
case "$*" in
  devices) printf 'List of devices attached\\nemulator-5554\\tdevice\\n\\n' ;;
  *"pm path"*) if [ -f "${path.join(root, 'installed')}" ]; then echo "package:/data/app/base.apk"; fi ;;
  *"resolve-activity"*) printf 'priority=0 preferredOrder=0\\ncom.acme.host/.MainActivity\\n' ;;
  *"getprop ro.build.version.sdk"*) if [ -f "${path.join(root, 'sdk')}" ]; then cat "${path.join(root, 'sdk')}"; else echo 35; fi ;;
  *"dumpsys package"*) if [ -f "${path.join(root, 'local-network')}" ]; then echo "android.permission.ACCESS_LOCAL_NETWORK: granted=true"; else echo "android.permission.ACCESS_LOCAL_NETWORK: granted=false"; fi ;;
  *"pm grant"*) touch "${path.join(root, 'local-network')}" ;;
  *) ;;
esac
`)

  chmodSync(path.join(binDirectory, 'adb'), 0o755)

  const commitToHost = (file, content) => {
    write(path.join(hostSource, file), content)

    git(hostSource, ['add', '-A'])

    git(hostSource, ['commit', '-qm', `change ${file}`])

    git(hostSource, ['push', '-q', repository, 'main'])
  }

  const readLog = (name) => {
    try {
      return readFileSync(path.join(root, name), 'utf-8').trim().split('\n').filter(Boolean)
    } catch {
      return []
    }
  }

  return {
    binDirectory,
    cache: path.join(root, 'cache'),
    commitToHost,
    hostPort,
    hostSource,
    markInstalled: () => write(path.join(root, 'installed'), ''),
    miniApp,
    miniAppPort,
    readLog,
    repository,
    revokeLocalNetwork: () => rmSync(path.join(root, 'local-network'), { force: true }),
    root,
    setEnvFile: (envFile) => {
      const config = readFileSync(configFile, 'utf-8')

      write(configFile, config.replace('    install:', `    envFile: ${JSON.stringify(envFile)},\n    install:`))
    },
    setSdkLevel: (level) => write(path.join(root, 'sdk'), `${level}\n`)
  }
}

const runTool = (workspace, args, { stopWhen = /Ready\./, timeout = 30000 } = {}) => new Promise((resolve) => {
  let output = ''

  const child = spawn(process.execPath, [BIN, ...args], {
    cwd: workspace.miniApp,
    env: {
      ...process.env,
      NO_COLOR: '1',
      PATH: `${workspace.binDirectory}${path.delimiter}${process.env.PATH}`,
      SURICATO_HOST_HOME: workspace.cache
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })

  const timer = setTimeout(() => child.kill('SIGKILL'), timeout)

  const handleData = (chunk) => {
    output += chunk

    if (stopWhen && stopWhen.test(output)) {
      stopWhen = null

      child.kill('SIGINT')
    }
  }

  child.stdout.on('data', handleData)

  child.stderr.on('data', handleData)

  child.on('close', (code) => {
    clearTimeout(timer)

    resolve({ code, output })
  })
})

const fetchText = async (port) => {
  const response = await fetch(`http://127.0.0.1:${port}`)

  return response.text()
}

export { createWorkspace, fetchText, getFreePort, git, runTool, write }
