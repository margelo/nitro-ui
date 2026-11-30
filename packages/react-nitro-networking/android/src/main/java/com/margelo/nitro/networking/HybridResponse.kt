package com.margelo.nitro.networking

import com.margelo.nitro.core.AnyJSON
import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import java.util.Locale

class HybridResponse
internal constructor(
  override val status: Double,
  private val rawHeaders: List<Map.Entry<String, String>>,
  override val url: String,
  override val redirected: Boolean,
  private val source: FetchRequest,
) : HybridResponseSpec() {
  override val headerEntries: Array<ResponseHeader>
    get() = Array(rawHeaders.size) { index ->
      val field = rawHeaders[index]
      ResponseHeader(field.key, field.value)
    }

  override val headers: Map<String, String>
    get() = buildMap {
      for ((field, value) in rawHeaders) {
        val name = field.lowercase(Locale.ROOT)
        val previous = get(name)
        val combined = if (previous == null) value else "$previous, $value"
        put(name, combined)
      }
    }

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

  override fun readBodyChunk(): Promise<ArrayBuffer?> {
    bodyUsed = true
    val promise = Promise<ArrayBuffer?>()
    try {
      source.readChunk { result ->
        result.fold({ chunk -> promise.resolve(chunk?.let(ArrayBuffer::wrap)) }, promise::reject)
      }
    } catch (error: Throwable) {
      promise.reject(error)
    }
    return promise
  }

  override fun cancelBody() {
    source.close()
  }

  @Suppress("deprecation")
  protected fun finalize() {
    source.close()
  }

  companion object : HybridResponseSpec.Companion
}
