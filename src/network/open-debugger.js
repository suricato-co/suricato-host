const STATUS_RESULTS = { 200: 'opened', 404: 'no-app' }

const openDebugger = async ({ fetchImpl = fetch, port, timeout = 10000 }) => {
  try {
    const response = await fetchImpl(`http://localhost:${port}/open-debugger`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeout)
    })

    return STATUS_RESULTS[response.status] ?? 'failed'
  } catch {
    return 'unreachable'
  }
}

export { openDebugger }
