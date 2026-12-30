import { postToHost } from './post-to-host.js'

const reloadApp = async ({ fetchImpl, port, timeout }) => {
  const status = await postToHost({ fetchImpl, path: '/reload', port, timeout })

  if (status === null) {
    return 'unreachable'
  }

  return status === 200 ? 'sent' : 'failed'
}

export { reloadApp }
