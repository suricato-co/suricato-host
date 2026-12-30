const postToHost = async ({ fetchImpl = fetch, path, port, timeout = 10000 }) => {
  try {
    const response = await fetchImpl(`http://localhost:${port}${path}`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeout)
    })

    return response.status
  } catch {
    return null
  }
}

export { postToHost }
