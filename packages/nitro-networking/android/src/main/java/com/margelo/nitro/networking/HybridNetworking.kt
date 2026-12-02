package com.margelo.nitro.networking

import android.content.ContentResolver
import android.content.Context
import com.margelo.nitro.core.Promise

class HybridNetworking : HybridNetworkingSpec() {
  companion object : HybridNetworkingSpec.Companion {
    private lateinit var contentResolver: ContentResolver

    internal fun initialize(context: Context) {
      val application = context.applicationContext
      contentResolver = application.contentResolver
      CronetTransport.initialize(application)
    }

    override fun fetch(url: String, options: RequestOptions?, cancellation: HybridFetchCancellationSpec?): Promise<HybridResponseSpec> {
      val result = Promise<HybridResponseSpec>()
      try {
        val operation = FetchRequest(url, result, contentResolver)
        operation.start(options, cancellation as HybridFetchCancellation?)
      } catch (error: Throwable) {
        result.reject(error)
      }
      return result
    }
  }
}
