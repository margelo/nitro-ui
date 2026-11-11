package com.margelo.nitro.networking

import android.content.Context
import com.margelo.nitro.core.Promise

class HybridNetworking : HybridNetworkingSpec() {
  companion object : HybridNetworkingSpec.Companion {
    internal fun initialize(context: Context) = CronetTransport.initialize(context)

    override fun fetch(url: String, options: RequestOptions?): Promise<HybridResponseSpec> {
      val result = Promise<HybridResponseSpec>()
      try {
        val operation = FetchRequest(url, options?.headers, result)
        operation.start()
      } catch (error: Throwable) {
        result.reject(error)
      }
      return result
    }
  }
}
