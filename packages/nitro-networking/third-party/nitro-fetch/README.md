Native transport code adapted from [react-native-nitro-fetch](https://github.com/margelo/react-native-nitro-fetch/tree/ab4fdd395c182fa5914c33af5cb3746d430877b0), under its MIT license in this directory.

The Android WebSocket backend uses the same pinned libwebsockets and mbedTLS revisions as upstream. Optional certificate pinning is omitted because this framework exposes no pinning API. Normal TLS certificate and hostname verification remains enabled against the included Mozilla CA bundle. `validateUrl` exposes the parser for synchronous constructor validation, and accepts and rejects the same URLs as the Apple implementation: any letter case in the scheme, and no fragment. IPv6 is enabled and bracketed IPv6 authorities are parsed and validated to preserve the previous Android API behavior.

Multipart uploads follow upstream's native Swift and Kotlin encoders. JavaScript supplies field names, text, and file references. For a JavaScript `File` without a URI, it supplies the file bytes.

The HTTP `ResponseBytes.kt` reader is adapted from upstream's `HybridNitroFetchClient.kt`. HTTP uses embedded Cronet 143.7445.0, including its direct callback executor and direct response buffers. The framework retains its header-first response, lazy body reading, UTF-8 decoding, and independent copies for repeated `arrayBuffer()` calls.

The local IPv6 adaptation is tracked upstream in [nitro-fetch#359](https://github.com/margelo/react-native-nitro-fetch/issues/359). Refresh the vendored parser when that fix is released.
