import { getDeviceKey, parseDevices, parseLauncherActivity, selectDevice } from '../android/adb.js'
import { parseSimulators, selectSimulator } from '../ios/simctl.js'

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

describe('ios simulators', () => {
  const output = JSON.stringify({
    devices: {
      'com.apple.CoreSimulator.SimRuntime.iOS-19-0': [
        { name: 'iPhone 17', state: 'Booted', udid: 'AAA' },
        { name: 'iPhone 17 Pro', state: 'Shutdown', udid: 'BBB' }
      ]
    }
  })

  it('parses booted simulators', () => {
    expect(parseSimulators(output)).toEqual([{ name: 'iPhone 17', runtime: 'iOS-19-0', udid: 'AAA' }])
  })

  it('selects like android', () => {
    expect(selectSimulator(parseSimulators(output))).toBe('AAA')

    expect(() => selectSimulator([])).toThrow('No iOS simulator is booted.')
  })
})
