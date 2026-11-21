package com.margelo.nitro.securestorage

class HybridSecureStorage : HybridSecureStorageSpec() {
  companion object : HybridSecureStorageSpec.Companion {
    override fun getString(key: String): String? = SecureStorageAndroid.getString(key)

    override fun setString(key: String, value: String) {
      SecureStorageAndroid.setString(key, value)
    }

    override fun remove(key: String) {
      SecureStorageAndroid.remove(key)
    }
  }
}
