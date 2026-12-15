import { parseSimulators, selectSimulator } from './simctl.js'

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
