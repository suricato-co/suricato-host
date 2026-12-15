import { canConnect } from './canConnect.js'

const isPortFree = async (port) => !(await canConnect(port))

export { isPortFree }
