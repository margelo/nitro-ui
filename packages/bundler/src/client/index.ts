import 'react-nitro-runtime'
import { DevRuntime } from 'rolldown/experimental/runtime'
import { WebSocket } from 'react-nitro-networking'
import { Application } from 'react-nitro-renderer/hybrids'
import type { Connected, FullReload } from '../protocol'

declare global {
  var __rolldown_runtime__: DevRuntime
}

globalThis.__rolldown_runtime__ = new DevRuntime('pending')
const socket = new WebSocket('ws://localhost:8081/hmr')
let reloading = false

socket.addOnMessageReceivedListener((data) => {
  try {
    if (typeof data !== 'string') throw new Error('Expected a text dev server update.')
    const message: Connected | FullReload = JSON.parse(data)
    if (message.type === 'Connected') {
      globalThis.__rolldown_runtime__.clientId = message.clientId
      socket.send('ready:app').catch(console.error)
    } else if (reloading === false) {
      reloading = true
      socket.close()
      Application.reloadRuntime()
    }
  } catch (error) {
    console.error(error)
  }
})
