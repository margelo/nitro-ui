package com.margelo.nitro.networking

import java.io.File
import java.io.IOException

/** Streams a native fetch to a caller-owned temporary file on the caller's IO dispatcher. */
internal suspend fun downloadToFile(
  url: String,
  headers: Map<String, String>?,
  destination: File,
  cancellation: HybridFetchCancellation,
) {
  val options = RequestOptions(RequestMethod.GET, null, null, headers)
  val response = HybridNetworking.fetch(url, options, cancellation).await()
  try {
    if (!response.ok) throw IOException("Download failed (HTTP ${response.status.toInt()}).")
    destination.outputStream().channel.use { channel ->
      while (true) {
        val chunk = response.readBodyChunk().await() ?: break
        val bytes = chunk.getBuffer(false)
        while (bytes.hasRemaining()) channel.write(bytes)
      }
    }
  } finally {
    response.cancelBody()
  }
}
