# React Nitro Networking

## Fetch

Call `Networking.fetch()` directly on the imported class:

```ts
import { Networking, Response } from 'react-nitro-networking'

const response = await Networking.fetch('https://example.com')
console.log(response instanceof Response) // true
console.log(await response.text())
```

Response bodies can be consumed once with `arrayBuffer()`, `text()`, or `json()`.
The first call sets `bodyUsed`; later or concurrent body reads reject.

## WebSockets

`new WebSocket(url)` starts connecting immediately. Each socket supports text and
`ArrayBuffer` messages. Listeners are additive and return a subscription with an idempotent `remove()`.

```ts
import { WebSocket } from 'react-nitro-networking'

const socket = new WebSocket('wss://example.com/socket')
const messages = socket.addOnMessageReceivedListener((data) => {
  console.log(data)
})
socket.addOnOpenedListener(() => console.log('Connected'))
socket.addOnErrorListener((error) => console.error(error))
socket.addOnClosedListener(() => console.log('Closed'))

try {
  // send() waits for the handshake if the connection is still opening.
  await socket.send('Hello')
} catch (error) {
  console.error('Could not send:', error)
}

// When the connection is no longer needed:
messages.remove()
socket.close()
```

Binary messages use the same methods. Await sends to preserve their order:

```ts
await socket.send(new Uint8Array([0, 1, 255]).buffer)
await socket.send(new ArrayBuffer(0))
```

Invalid URLs throw from the constructor. Handshake and transport failures notify error listeners,
then closed listeners. Late opened listeners are notified if the socket is still open; late error
and closed listeners receive the terminal outcome. `close()` is idempotent, releases listeners,
and reports local shutdown without waiting for a peer acknowledgement. Reconnecting requires a new socket.

Receiving starts immediately. Until the first message listener is registered, up to 64 messages
or 1 MiB are buffered. Exceeding either limit closes the connection with an error. After the first
subscription, messages without listeners are discarded. Closing also discards buffered messages.

The current implementation supports Apple platforms through `URLSessionWebSocketTask`.
