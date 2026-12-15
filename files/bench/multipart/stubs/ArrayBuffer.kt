package com.margelo.nitro.core

// Stand-in for Nitro's ArrayBuffer. MultipartBody.Part copies it once in its constructor in both arms.
class ArrayBuffer(private val data: ByteArray) {
  fun toByteArray(): ByteArray = data.copyOf()
}
