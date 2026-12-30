import { postToHost } from './post-to-host.js'

const STATUS_RESULTS = { 200: 'opened', 404: 'no-app' }

const openDebugger = async ({ fetchImpl, port, timeout }) => {
  const status = await postToHost({ fetchImpl, path: '/open-debugger', port, timeout })

  if (status === null) {
    return 'unreachable'
  }

  return STATUS_RESULTS[status] ?? 'failed'
}

export { openDebugger }
