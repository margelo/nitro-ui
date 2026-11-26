package com.margelo.nitro.networking

import android.content.ContentResolver
import android.content.Context
import android.net.Uri
import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import java.io.File
import java.io.IOException

class HybridNetworking : HybridNetworkingSpec() {
  companion object : HybridNetworkingSpec.Companion {
    private lateinit var contentResolver: ContentResolver

    internal fun initialize(context: Context) {
      val application = context.applicationContext
      contentResolver = application.contentResolver
      CronetTransport.initialize(application)
    }

    override fun readFormDataFile(uri: String): Promise<ArrayBuffer> = Promise.parallel {
      val fileUri = if (uri.startsWith('/')) {
        val file = File(uri)
        Uri.fromFile(file)
      } else {
        Uri.parse(uri)
      }
      val input = contentResolver.openInputStream(fileUri) ?: throw IOException("Could not open form file: $uri")
      val bytes = input.use { it.readBytes() }
      ArrayBuffer.copy(bytes)
    }

    override fun fetch(url: String, options: RequestOptions?): Promise<HybridResponseSpec> {
      val result = Promise<HybridResponseSpec>()
      try {
        val operation = FetchRequest(url, result)
        operation.start(options)
      } catch (error: Throwable) {
        result.reject(error)
      }
      return result
    }
  }
}
