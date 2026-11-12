package com.margelo.nitro.storage

import com.tencent.mmkv.MMKV
import java.security.MessageDigest

class HybridStorage : HybridStorageSpec() {
  companion object : HybridStorageSpec.Companion {
    override fun open(id: String): HybridKeyValueStoreSpec {
      check(MMKV.getRootDir() != null) {
        "Call StorageModule.initialize(context) before accessing storage."
      }
      val identifier = storageIdentifier(id)
      val store = MMKV.mmkvWithID(identifier)
      return HybridKeyValueStore(store)
    }

    private fun storageIdentifier(id: String): String {
      val bytes = id.toByteArray(Charsets.UTF_8)
      val hasher = MessageDigest.getInstance("SHA-256")
      val digest = hasher.digest(bytes)
      val digits = "0123456789abcdef"
      val identifier = StringBuilder("react-nitro-storage-")
      for (byte in digest) {
        val unsigned = byte.toInt() and 0xff
        identifier.append(digits[unsigned ushr 4])
        identifier.append(digits[unsigned and 0x0f])
      }
      return identifier.toString()
    }
  }
}
