import { writeFileSync } from 'node:fs'
import path from 'node:path'

import { isPortFree } from '../src/network/is-port-free.js'
import { createWorkspace, runTool, write } from './suricato-host.fixtures.js'

const isUnix = process.platform !== 'win32'

const describeUnix = isUnix ? describe : describe.skip

const findCloneDirectory = (workspace) => path.join(workspace.cache, 'local', path.basename(workspace.root), 'host', 'main')

describeUnix('suricato-host (integration)', () => {
  let workspace

  beforeEach(async () => {
    workspace = await createWorkspace()
  })

  it('clones, installs, serves both apps with the right env, and frees the ports on Ctrl+C', async () => {
    const result = await runTool(workspace, ['start'])

    expect(result.code).toBe(0)

    expect(result.output).toContain('[1/4] Syncing host host@main')

    expect(result.output).toContain(`cloned ${workspace.repository} at main`)

    expect(result.output).toContain(`[cart] listening on ${workspace.miniAppPort}`)

    expect(result.output).toContain(`[host] listening on ${workspace.hostPort}`)

    expect(result.output).toContain('Stopped.')

    expect(workspace.readLog('installs.log')).toEqual(['install'])

    expect(await isPortFree(workspace.hostPort)).toBe(true)

    expect(await isPortFree(workspace.miniAppPort)).toBe(true)
  })

  it('does not install again until the lockfile changes', async () => {
    await runTool(workspace, ['start'])

    const second = await runTool(workspace, ['start'])

    expect(second.output).toContain('already at')

    expect(second.output).toContain('up to date')

    expect(workspace.readLog('installs.log')).toHaveLength(1)

    workspace.commitToHost('package-lock.json', '{"lockfileVersion":3,"changed":true}\n')

    const third = await runTool(workspace, ['start'])

    expect(third.output).toContain('package-lock.json changed')

    expect(workspace.readLog('installs.log')).toHaveLength(2)
  })

  it('builds on android only when needed and opens the app otherwise', async () => {
    const first = await runTool(workspace, ['android'])

    expect(first.code).toBe(0)

    expect(first.output).toContain(`[5/7] Reversing ports on emulator-5554: ${workspace.hostPort}, ${workspace.miniAppPort}`)

    expect(first.output).toContain(`[6/7] Warming up the host bundle (http://localhost:${workspace.hostPort}/index.bundle?platform=android&dev=true)`)

    expect(first.output).toContain('the app is not installed on this device')

    expect(workspace.readLog('builds.log')).toEqual(['emulator-5554 cart'])

    workspace.markInstalled()

    const second = await runTool(workspace, ['android'])

    expect(second.output).toContain('[7/7] Native code unchanged, opening com.acme.host')

    expect(workspace.readLog('builds.log')).toHaveLength(1)

    expect(workspace.readLog('adb.log')).toContain('-s emulator-5554 shell am start -n com.acme.host/.MainActivity')

    workspace.commitToHost('android/app/build.gradle', 'applicationId "com.acme.host"\nversionCode 2\n')

    const third = await runTool(workspace, ['android'])

    expect(third.output).toContain('native code changed')

    expect(workspace.readLog('builds.log')).toHaveLength(2)
  })

  it('grants the local network permission on Android 17 after a build and before opening', async () => {
    workspace.setSdkLevel(37)

    const first = await runTool(workspace, ['android'])

    expect(first.output).toContain('Granted android.permission.ACCESS_LOCAL_NETWORK (Android API 37)')

    expect(first.output).toContain('Restarting com.acme.host to use it')

    expect(workspace.readLog('adb.log')).toContain('-s emulator-5554 shell pm grant com.acme.host android.permission.ACCESS_LOCAL_NETWORK')

    expect(workspace.readLog('adb.log')).toContain('-s emulator-5554 shell am force-stop com.acme.host')

    workspace.markInstalled()

    const second = await runTool(workspace, ['android'])

    expect(second.output).toContain('Native code unchanged, opening com.acme.host')

    expect(second.output).not.toContain('Granted android.permission.ACCESS_LOCAL_NETWORK')

    workspace.revokeLocalNetwork()

    const third = await runTool(workspace, ['android'])

    expect(third.output).toContain('Granted android.permission.ACCESS_LOCAL_NETWORK (Android API 37)')

    expect(workspace.readLog('adb.log').filter((line) => line.includes('pm grant'))).toHaveLength(2)
  })

  it('leaves the permission alone before Android 17', async () => {
    await runTool(workspace, ['android'])

    expect(workspace.readLog('adb.log').some((line) => line.includes('pm grant') || line.includes('dumpsys'))).toBe(false)
  })

  it('gives host.envFile to every host command and never to the mini app', async () => {
    workspace.setEnvFile('.env.host')

    write(path.join(workspace.miniApp, '.env.host'), 'HOST_SECRET=s3cret\nFAKE_LABEL=from-file\n')

    const result = await runTool(workspace, ['android'])

    expect(result.code).toBe(0)

    expect(result.output).toContain('host env from .env.host (2 variables)')

    expect(result.output).not.toContain('s3cret')

    expect(workspace.readLog('env.log').sort()).toEqual(['host s3cret', 'install s3cret', 'mini-app undefined', 'run s3cret'])
  })

  it('stops before cloning when host.envFile does not exist', async () => {
    workspace.setEnvFile('.env.host')

    const result = await runTool(workspace, ['start'], { stopWhen: null })

    expect(result.code).toBe(1)

    expect(result.output).toContain('host.envFile does not exist: ')

    expect(result.output).toContain('.env.host')

    expect(result.output).not.toContain('cloned')

    const report = await runTool(workspace, ['doctor'], { stopWhen: null })

    expect(report.output).toContain('host.envFile does not exist: ')
  })

  it('uses --host-path without touching the cache', async () => {
    const result = await runTool(workspace, ['start', '--host-path', workspace.hostSource])

    expect(result.code).toBe(0)

    expect(result.output).toContain('using the local copy (--host-path)')

    expect(result.output).not.toContain('cloned')
  })

  it('refuses a cached clone with local changes', async () => {
    await runTool(workspace, ['sync'], { stopWhen: null })

    writeFileSync(path.join(findCloneDirectory(workspace), 'server.js'), 'edited')

    const result = await runTool(workspace, ['start'], { stopWhen: null })

    expect(result.code).toBe(3)

    expect(result.output).toContain('The cached host clone has local changes')

    expect(result.output).toContain('suricato-host clean')
  })

  it('stops everything and exits with 4 when a dev server dies', async () => {
    workspace.commitToHost('server.js', 'process.stdout.write("boom\\n")\nsetTimeout(() => process.exit(7), 300)\n')

    const result = await runTool(workspace, ['start'], { stopWhen: null })

    expect(result.code).toBe(4)

    expect(result.output).toContain('The host dev server stopped (exit code 7).')

    expect(result.output).toContain('boom')

    expect(await isPortFree(workspace.miniAppPort)).toBe(true)
  })

  it('cleans the clone of the current ref', async () => {
    await runTool(workspace, ['sync'], { stopWhen: null })

    const result = await runTool(workspace, ['clean'], { stopWhen: null })

    expect(result.code).toBe(0)

    expect(result.output).toContain(`Removed ${findCloneDirectory(workspace)}`)
  })
})
