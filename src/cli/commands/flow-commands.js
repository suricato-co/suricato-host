import { runFlow } from './run-flow.js'

const android = (context) => runFlow({ context, platform: 'android', stage: 'device' })

const ios = (context) => runFlow({ context, platform: 'ios', stage: 'device' })

const start = (context) => runFlow({ context, stage: 'serve' })

const sync = (context) => runFlow({ context, stage: 'sync' })

export { android, ios, start, sync }
