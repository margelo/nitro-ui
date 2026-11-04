HTTP response buffers are adapted from [react-native-nitro-fetch](https://github.com/margelo/react-native-nitro-fetch/tree/ab4fdd395c182fa5914c33af5cb3746d430877b0), under its MIT license in this directory.

`ResponseBytes.kt` retains upstream's direct Cronet read buffers. The framework preserves header-first responses, lazy body reading, UTF-8 decoding, and independent copies for repeated `arrayBuffer()` calls.

The WebSocket prerequisites pin libwebsockets and mbedTLS to the same revisions used by upstream. `cacert.pem` is its unmodified Mozilla CA bundle; native transport code is added in the next PR.
