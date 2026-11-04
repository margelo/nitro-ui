package com.margelo.nitro.networking

import com.margelo.nitro.core.AnyJSON
import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise

class HybridResponse
internal constructor(
  override val status: Double,
  override val headers: Map<String, String>,
  override val url: String,
  override val redirected: Boolean,
  private val source: FetchRequest,
) : HybridResponseSpec() {
  override val ok
    get() = status >= 200 && status < 300

  override val statusText = ""
  override val type = ResponseType.BASIC
  override var bodyUsed = false
    private set

  override fun arrayBuffer(): Promise<ArrayBuffer> {
    bodyUsed = true
    return Promise.async {
      val bytes = source.readBody()
      ArrayBuffer.copy(bytes)
    }
  }

  private suspend fun decodedBody(): String {
    val bytes = source.readBody()
    val decoded = Charsets.UTF_8.decode(bytes)
    val text = decoded.toString()
    return text.removePrefix("\uFEFF")
  }

  override fun text(): Promise<String> {
    bodyUsed = true
    return Promise.async { decodedBody() }
  }

  override fun json(): Promise<AnyJSON> {
    bodyUsed = true
    return Promise.async {
      val text = decodedBody()
      AnyJSON(text)
    }
  }

  @Suppress("deprecation")
  protected fun finalize() {
    source.close()
  }

  companion object : HybridResponseSpec.Companion
}
