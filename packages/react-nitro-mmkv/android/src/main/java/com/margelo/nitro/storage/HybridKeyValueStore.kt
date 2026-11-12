package com.margelo.nitro.storage

import com.tencent.mmkv.MMKV

class HybridKeyValueStore(private val store: MMKV) : HybridKeyValueStoreSpec() {
  companion object : HybridKeyValueStoreSpec.Companion

  override fun getString(key: String): String? {
    validateKey(key)
    return store.decodeString(key)
  }

  override fun setString(key: String, value: String) {
    validateKey(key)
    val saved = store.encode(key, value)
    check(saved) { "Could not write to key-value store." }
  }

  override fun remove(key: String) {
    validateKey(key)
    store.removeValueForKey(key)
    val remains = store.containsKey(key)
    check(remains == false) { "Could not remove value from key-value store." }
  }

  private fun validateKey(key: String) {
    require(key.isNotEmpty()) { "Storage key must be a nonempty string." }
  }
}
