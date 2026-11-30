package com.margelo.nitro.networking

// Adapted from react-native-nitro-fetch. See third-party/nitro-fetch/LICENSE.
import java.nio.ByteBuffer
import org.chromium.net.UrlResponseInfo

/** Cronet reads into the final buffer while it has room, without an intermediate copy. */
internal class ResponseBytes private constructor(
  capacity: Int,
  private val declared: Long,
  private val streaming: Boolean = false,
) {
  private var buffer = ByteBuffer.allocateDirect(capacity)
  private val scratch by lazy { ByteBuffer.allocateDirect(SCRATCH_SIZE) }

  val size get() = buffer.position()
  val isEmpty get() = size == 0

  // Streamed bytes are taken while Cronet reads, so Cronet only writes into the scratch buffer.
  fun readTarget(): ByteBuffer = if (!streaming && buffer.hasRemaining()) buffer else scratch

  fun didRead(target: ByteBuffer) {
    if (target === buffer) return
    target.flip()
    val needed = buffer.position().toLong() + target.remaining()
    if (needed > buffer.capacity()) {
      if (needed > MAX_SIZE) throw OutOfMemoryError("Response body too large.")
      var capacity = maxOf(needed, buffer.capacity() * 2L)
      capacity = minOf(capacity, MAX_SIZE.toLong())
      if (declared >= needed) capacity = minOf(capacity, declared)
      val allocationSize = capacity.toInt()
      val grown = ByteBuffer.allocateDirect(allocationSize)
      buffer.flip()
      grown.put(buffer)
      buffer = grown
    }
    buffer.put(target)
    target.clear()
  }

  fun finish(): ByteBuffer = trimmed().asReadOnlyBuffer()

  /** Hands out the bytes read so far, sized exactly, and starts an empty buffer. */
  fun take(): ByteBuffer {
    val size = buffer.position()
    buffer.flip()
    if (buffer.capacity() - size > size / 2) {
      val chunk = ByteBuffer.allocateDirect(size)
      chunk.put(buffer)
      chunk.flip()
      buffer.clear()
      return chunk
    }
    val chunk = buffer.slice()
    buffer = ByteBuffer.allocateDirect(SCRATCH_SIZE)
    return chunk
  }

  private fun trimmed(): ByteBuffer {
    val size = buffer.position()
    buffer.flip()
    if (buffer.capacity() - size > size / 2) {
      val trimmed = ByteBuffer.allocateDirect(size)
      trimmed.put(buffer)
      trimmed.flip()
      return trimmed
    }
    return buffer
  }

  companion object {
    private const val MAX_SIZE = Int.MAX_VALUE - 8
    private const val MAX_PRESIZE = 32L * 1024 * 1024
    private const val SCRATCH_SIZE = 64 * 1024

    fun forResponse(info: UrlResponseInfo, streaming: Boolean): ResponseBytes {
      if (streaming) return ResponseBytes(SCRATCH_SIZE, -1, streaming = true)
      val status = info.httpStatusCode
      if (status == 204 || status == 205 || status == 304) return ResponseBytes(0, 0)
      var declared = -1L
      var identity = true
      for (header in info.allHeadersAsList) {
        if (header.key.equals("Content-Length", ignoreCase = true)) {
          val value = header.value.trim()
          val parsed = value.toLongOrNull()
          if (parsed != null && parsed >= 0) declared = parsed
        }
        if (header.key.equals("Content-Encoding", ignoreCase = true)) {
          val encoding = header.value.trim()
          identity = encoding.equals("identity", ignoreCase = true)
        }
      }
      if (!identity) declared = -1
      if (declared in 0..MAX_PRESIZE) {
        val capacity = declared.toInt()
        return ResponseBytes(capacity, declared)
      }
      return ResponseBytes(SCRATCH_SIZE, declared)
    }
  }
}
