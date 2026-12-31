const createWebSocket = () => {
  const sockets = []

  class FakeWebSocket extends EventTarget {
    constructor(url) {
      super()

      this.url = url

      sockets.push(this)
    }

    close() {
      this.dispatchEvent(new Event('close'))
    }

    receive(data) {
      this.dispatchEvent(new MessageEvent('message', { data }))
    }

    compile(hash, platform = 'android') {
      this.receive(JSON.stringify({ action: 'compiling', body: { name: platform } }))

      this.receive(JSON.stringify({ action: 'hash', body: { hash, name: platform } }))

      this.receive(JSON.stringify({ action: 'ok', body: { name: platform } }))
    }
  }

  return { sockets, WebSocketImpl: FakeWebSocket }
}

export { createWebSocket }
