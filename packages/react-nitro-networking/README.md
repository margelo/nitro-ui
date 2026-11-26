# React Nitro Networking

## Fetch

Call `Networking.fetch()` directly on the imported class:

```ts
import { Networking, Response } from 'react-nitro-networking'

const response = await Networking.fetch('https://example.com')
console.log(response instanceof Response) // true
console.log(await response.text())
```

Pass request headers as an optional string record:

```ts
const response = await Networking.fetch('https://example.com/api/items', {
  headers: { Accept: 'application/json' },
})
```

Pass a method and a UTF-8 string or an `ArrayBuffer` to send a request body:

```ts
const body = JSON.stringify({ text: 'Hello' })
const response = await Networking.fetch('https://example.com/api/items', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: body,
})
```

The method defaults to GET. GET and HEAD reject a body. Without an explicit
Content-Type, text uses `text/plain;charset=UTF-8` and bytes use
`application/octet-stream`.

The runtime's global `fetch` accepts the same options. Requests with headers
or a body reject cross-origin redirects. Other requests follow the platform's
redirect behavior.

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

Apple platforms use `URLSessionWebSocketTask`; Android uses Nitro Fetch's native
libwebsockets/mbedTLS transport, with no Java payload bridge. On Android,
`send()` resolves when the native send queue accepts the message. Use an application
acknowledgement when delivery needs to be confirmed. The Android host closes its
network operations when the runtime ends.

## Android HTTP

HTTP uses the embedded Cronet engine from [react-native-nitro-fetch](https://github.com/margelo/react-native-nitro-fetch), with HTTP/2, QUIC, Brotli, and a shared 50 MiB disk cache. It does not require Google Play Services. The runtime prewarms the engine with the application context.

Fetch resolves when response headers arrive. Body methods start reading on demand, with Cronet writing into direct buffers. Repeated body reads remain supported; `arrayBuffer()` returns an independent copy each time.

Native transport sources, pinned revisions, and license attribution are documented in [third-party/nitro-fetch](third-party/nitro-fetch/README.md).
