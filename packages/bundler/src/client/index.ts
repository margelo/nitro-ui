import 'react-nitro-runtime'
import { WebSocket } from 'react-nitro-networking'
import { Application } from 'react-nitro-renderer/hybrids'
import type { Connected, Update } from '../protocol'
import { createHMR } from './hmr'

const socket = new WebSocket('ws://localhost:8081/hmr')
const applyUpdate = createHMR('pending')
let sequence = 0
let reloading = false

function reload() {
  if (reloading) return
  reloading = true
  socket.close()
  Application.reloadRuntime()
}

socket.addOnMessageReceivedListener((data) => {
  try {
    if (typeof data !== 'string') throw new Error('Expected a text dev server update.')
    const update: Connected | Update = JSON.parse(data)
    if (update.type === 'Connected') {
      globalThis.__rolldown_runtime__.clientId = update.clientId
      socket.send('ready:app').catch(console.error)
      return
    }
    if (update.type === 'FullReload' || update.seq !== sequence + 1) return reload()
    if (applyUpdate(update) === false) return reload()
    sequence = update.seq
    socket.send(update.filename).catch(console.error)
  } catch (error) {
    console.error(error)
    reload()
  }
})
