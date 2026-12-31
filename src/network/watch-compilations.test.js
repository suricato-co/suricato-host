import { jest } from '@jest/globals'

import { watchCompilations } from './watch-compilations.js'
import { createWebSocket } from './web-socket.fixtures.js'

const setup = () => {
  const { sockets, WebSocketImpl } = createWebSocket()

  const onChange = jest.fn()

  const onUnavailable = jest.fn()

  const stop = watchCompilations({ onChange, onUnavailable, port: 9101, WebSocketImpl })

  return { onChange, onUnavailable, socket: sockets[0], stop }
}

describe('watchCompilations', () => {
  it('listens to the dev server of the mini app', () => {
    const { socket } = setup()

    expect(socket.url).toBe('ws://localhost:9101/__hmr')
  })

  it('skips the first compilation and reports the next ones', () => {
    const { onChange, socket } = setup()

    socket.compile('a')

    expect(onChange).not.toHaveBeenCalled()

    socket.compile('b')

    socket.compile('c')

    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('ignores a compilation with the same hash', () => {
    const { onChange, socket } = setup()

    socket.compile('a')

    socket.compile('a')

    expect(onChange).not.toHaveBeenCalled()
  })

  it('tracks each platform on its own', () => {
    const { onChange, socket } = setup()

    socket.compile('a', 'android')

    socket.compile('b', 'ios')

    expect(onChange).not.toHaveBeenCalled()

    socket.compile('c', 'ios')

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it.each(['not json', 'null', '{}', '{"action":"ok"}'])('ignores the message %s', (data) => {
    const { onChange, socket } = setup()

    socket.receive(data)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('reports a lost connection once', () => {
    const { onUnavailable, socket } = setup()

    socket.close()

    socket.close()

    expect(onUnavailable).toHaveBeenCalledTimes(1)
  })

  it('stops without reporting a lost connection', () => {
    const { onUnavailable, stop } = setup()

    stop()

    expect(onUnavailable).not.toHaveBeenCalled()
  })
})
