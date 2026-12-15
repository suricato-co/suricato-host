const DEFAULT_WARMUP_PATH = '/index.bundle?platform={platform}&dev=true'

const resolveWarmupUrl = ({ path, platform, port }) => {
  if (!path) {
    return null
  }

  const resolved = path.replaceAll('{platform}', platform)

  return `http://localhost:${port}${resolved.startsWith('/') ? '' : '/'}${resolved}`
}

const warmUpBundle = async ({ fetchImpl = fetch, timeout, url }) => {
  const startedAt = Date.now()

  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeout) })

    const body = await response.arrayBuffer()

    return {
      bytes: body.byteLength,
      ok: response.ok,
      seconds: (Date.now() - startedAt) / 1000,
      status: response.status
    }
  } catch (error) {
    return { error: error.message, ok: false, seconds: (Date.now() - startedAt) / 1000 }
  }
}

export { DEFAULT_WARMUP_PATH, resolveWarmupUrl, warmUpBundle }
