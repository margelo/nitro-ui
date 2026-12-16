package com.margelo.nitro.core

import java.security.SecureRandom

class HybridSecureRandom : HybridSecureRandomSpec() {
  companion object : HybridSecureRandomSpec.Companion {
    private val random = SecureRandom()

    override fun fill(buffer: ArrayBuffer, byteOffset: Double, byteLength: Double) {
      val offset = byteOffset.toInt()
      val count = byteLength.toInt()
      require(offset.toDouble() == byteOffset && count.toDouble() == byteLength && offset >= 0 && count >= 0 && count <= buffer.size - offset) {
        "The byte range does not fit in the buffer."
      }
      val bytes = ByteArray(count)
      random.nextBytes(bytes)
      // The JS-owned storage is valid for this synchronous call.
      val target = buffer.getBuffer(false)
      target.position(offset)
      target.put(bytes)
    }
  }
}
