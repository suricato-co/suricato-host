import * as adb from './android/adb.js'
import * as simctl from './ios/simctl.js'

const PLATFORMS = {
  android: {
    allowLocalNetwork: adb.allowLocalNetwork,
    getAppId: (host) => host.android.applicationId,
    getDeviceKey: adb.getDeviceKey,
    getRunCommand: (host) => host.android.run,
    getRunEnv: (deviceId) => ({ ANDROID_SERIAL: deviceId }),
    isAppInstalled: adb.isAppInstalled,
    label: 'Android',
    launchApp: adb.launchApp,
    listTargets: adb.listDevices,
    prepareTarget: (exec, deviceId, ports) => adb.reversePorts(exec, deviceId, ports),
    restartApp: adb.restartApp,
    selectTarget: adb.selectDevice
  },
  ios: {
    allowLocalNetwork: () => Promise.resolve({ status: 'not-needed' }),
    getAppId: (host) => host.ios.bundleId,
    getDeviceKey: (_exec, udid) => Promise.resolve(udid),
    getRunCommand: (host) => host.ios.run,
    getRunEnv: () => ({}),
    isAppInstalled: simctl.isAppInstalled,
    label: 'iOS',
    launchApp: simctl.launchApp,
    listTargets: simctl.listSimulators,
    prepareTarget: () => Promise.resolve(),
    restartApp: simctl.launchApp,
    selectTarget: simctl.selectSimulator
  }
}

export { PLATFORMS }
