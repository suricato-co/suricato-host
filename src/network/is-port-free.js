import { canConnect } from './can-connect.js'

const isPortFree = async (port) => !(await canConnect(port))

export { isPortFree }
