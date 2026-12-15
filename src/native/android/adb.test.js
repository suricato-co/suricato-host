import { allowLocalNetwork, getDeviceKey, parseDevices, parseLauncherActivity, parsePermissionState, selectDevice } from './adb.js'

describe('android devices', () => {
  const output = 'List of devices attached\nemulator-5554\tdevice\nR58M12345\tunauthorized\n\n'

  it('parses adb devices', () => {
    expect(parseDevices(output)).toEqual([
      { serial: 'emulator-5554', state: 'device' },
      { serial: 'R58M12345', state: 'unauthorized' }
    ])
  })

  it('picks the only ready device', () => {
    expect(selectDevice(parseDevices(output))).toBe('emulator-5554')
  })

  it('fails when nothing is ready, listing the states', () => {
    expect(() => selectDevice([{ serial: 'R58M12345', state: 'unauthorized' }])).toThrow(expect.objectContaining({
      details: ['R58M12345: unauthorized'],
      exitCode: 2,
      message: 'No Android device is connected.'
    }))
  })

  it('asks for --device when there is more than one', () => {
    const devices = [{ serial: 'a', state: 'device' }, { serial: 'b', state: 'device' }]

    expect(() => selectDevice(devices)).toThrow('More than one Android device is connected.')

    expect(selectDevice(devices, 'b')).toBe('b')

    expect(() => selectDevice(devices, 'c')).toThrow('Android device "c" is not connected.')
  })
})

describe('getDeviceKey', () => {
  const createExec = (stdout, code = 0) => () => Promise.resolve({ code, stderr: '', stdout })

  it('uses the AVD name for emulators, so a new serial keeps the build state', async () => {
    expect(await getDeviceKey(createExec('Pixel_10\nOK\n'), 'emulator-5556')).toBe('avd:Pixel_10')
  })

  it('falls back to the serial', async () => {
    expect(await getDeviceKey(createExec('', 1), 'emulator-5554')).toBe('emulator-5554')

    expect(await getDeviceKey(createExec('OK\n'), 'emulator-5554')).toBe('emulator-5554')

    expect(await getDeviceKey(() => {
      throw new Error('should not run')
    }, 'R58M12345')).toBe('R58M12345')
  })
})

describe('parseLauncherActivity', () => {
  it('reads the component from resolve-activity', () => {
    expect(parseLauncherActivity('priority=0 preferredOrder=0 match=0x108000\ncom.suricato.surikids/.MainActivity\n')).toBe('com.suricato.surikids/.MainActivity')

    expect(parseLauncherActivity('No activity found\n')).toBeNull()
  })
})

describe('parsePermissionState', () => {
  const permission = 'android.permission.ACCESS_LOCAL_NETWORK'

  it('reads the runtime permission from dumpsys', () => {
    expect(parsePermissionState(`    runtime permissions:\n      ${permission}: granted=false, flags=[ USER_SENSITIVE_WHEN_GRANTED ]\n`, permission)).toBe('denied')

    expect(parsePermissionState(`      ${permission}: granted=true\n`, permission)).toBe('granted')

    expect(parsePermissionState('    requested permissions:\n      android.permission.INTERNET\n', permission)).toBe('not-requested')
  })
})

describe('allowLocalNetwork', () => {
  const createExec = ({ dumpsys = '', grant = { code: 0, stderr: '', stdout: '' }, sdk }) => {
    const calls = []

    const exec = (_command, args) => {
      calls.push(args.slice(2).join(' '))

      if (args.includes('getprop')) {
        return Promise.resolve({ code: 0, stderr: '', stdout: `${sdk}\n` })
      }

      if (args.includes('dumpsys')) {
        return Promise.resolve({ code: 0, stderr: '', stdout: dumpsys })
      }

      return Promise.resolve(grant)
    }

    return { calls, exec }
  }

  const denied = 'android.permission.ACCESS_LOCAL_NETWORK: granted=false\n'

  it('does nothing before Android 17 (API 37)', async () => {
    const { calls, exec } = createExec({ dumpsys: denied, sdk: 36 })

    expect(await allowLocalNetwork(exec, 'emulator-5554', 'com.acme.host')).toEqual(expect.objectContaining({ sdk: 36, status: 'not-needed' }))

    expect(calls).toEqual(['shell getprop ro.build.version.sdk'])
  })

  it('grants the permission on Android 17 when the app asks for it', async () => {
    const { calls, exec } = createExec({ dumpsys: denied, sdk: 37 })

    expect(await allowLocalNetwork(exec, 'emulator-5554', 'com.acme.host')).toEqual(expect.objectContaining({ sdk: 37, status: 'granted' }))

    expect(calls).toContain('shell pm grant com.acme.host android.permission.ACCESS_LOCAL_NETWORK')
  })

  it('skips the grant when it is already granted or not requested', async () => {
    const granted = createExec({ dumpsys: 'android.permission.ACCESS_LOCAL_NETWORK: granted=true\n', sdk: 37 })

    expect((await allowLocalNetwork(granted.exec, 'emulator-5554', 'com.acme.host')).status).toBe('already-granted')

    const missing = createExec({ dumpsys: '', sdk: 37 })

    expect((await allowLocalNetwork(missing.exec, 'emulator-5554', 'com.acme.host')).status).toBe('not-requested')

    expect([...granted.calls, ...missing.calls].some((call) => call.includes('pm grant'))).toBe(false)
  })

  it('reports a grant that fails', async () => {
    const grant = { code: 255, stderr: 'Exception occurred while executing \'grant\':\njava.lang.SecurityException\n', stdout: '' }

    const { exec } = createExec({ dumpsys: denied, grant, sdk: 37 })

    expect(await allowLocalNetwork(exec, 'emulator-5554', 'com.acme.host')).toEqual(expect.objectContaining({
      error: 'Exception occurred while executing \'grant\':',
      status: 'failed'
    }))
  })
})
