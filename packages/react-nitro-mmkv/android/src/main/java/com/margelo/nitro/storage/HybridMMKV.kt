package com.margelo.nitro.storage

import com.margelo.nitro.core.ArrayBuffer
import com.tencent.mmkv.MMKV

class HybridMMKV(
  override val id: String,
  private val store: MMKV,
) : HybridMMKVSpec() {
  companion object : HybridMMKVSpec.Companion

  override val length: Double
    get() {
      val count = store.count()
      return count.toDouble()
    }

  override val byteSize: Double
    get() {
      val bytes = store.actualSize()
      return bytes.toDouble()
    }

  override fun set(key: String, value: Variant_Boolean_ArrayBuffer_String_Double) {
    require(key.isNotEmpty()) { "MMKV key must be a nonempty string." }
    val saved = when (value) {
      is Variant_Boolean_ArrayBuffer_String_Double.First -> store.encode(key, value.value)
      is Variant_Boolean_ArrayBuffer_String_Double.Second -> {
        val bytes = value.value.toByteArray()
        store.encode(key, bytes)
      }
      is Variant_Boolean_ArrayBuffer_String_Double.Third -> store.encode(key, value.value)
      is Variant_Boolean_ArrayBuffer_String_Double.Fourth -> store.encode(key, value.value)
    }
    check(saved) { "Could not write to MMKV." }
  }

  override fun getString(key: String): String? {
    return store.decodeString(key)
  }

  override fun getNumber(key: String): Double? {
    val exists = contains(key)
    if (exists == false) return null
    return store.decodeDouble(key)
  }

  override fun getBoolean(key: String): Boolean? {
    val exists = contains(key)
    if (exists == false) return null
    return store.decodeBool(key)
  }

  override fun getBuffer(key: String): ArrayBuffer? {
    val bytes = store.decodeBytes(key) ?: return null
    return ArrayBuffer.copy(bytes)
  }

  override fun contains(key: String): Boolean {
    return store.containsKey(key)
  }

  override fun remove(key: String): Boolean {
    val exists = contains(key)
    if (exists == false) return false
    store.removeValueForKey(key)
    val remains = store.containsKey(key)
    check(remains == false) { "Could not remove value from MMKV." }
    return true
  }

  override fun getAllKeys(): Array<String> {
    return store.allKeys() ?: emptyArray()
  }

  override fun clearAll() {
    store.clearAll()
  }

  override fun trim() {
    store.trim()
    store.clearMemoryCache()
  }
}
