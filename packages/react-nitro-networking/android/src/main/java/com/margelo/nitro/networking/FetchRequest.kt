package com.margelo.nitro.networking

import android.net.Uri
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.createMainHandler
import java.io.IOException
import java.nio.ByteBuffer
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.CompletableDeferred
import org.chromium.net.CronetException
import org.chromium.net.UrlRequest
import org.chromium.net.UrlResponseInfo
import org.chromium.net.apihelpers.UploadDataProviders

internal class FetchRequest(
  private val url: String,
  private var result: Promise<HybridResponseSpec>?,
) : UrlRequest.Callback(), AutoCloseable {
  private var authorizedRequest: RequestData? = null
  private var redirectCount = 0
  private val handler = createMainHandler()
  private val generation = RuntimeResources.generation
  private val terminal = AtomicBoolean(false)
  private val reading = AtomicBoolean(false)
  private val metadata = CompletableDeferred<UrlResponseInfo>()
  private val body = CompletableDeferred<ByteBuffer>()
  @Volatile private var request: UrlRequest? = null
  @Volatile private var bytes: ResponseBytes? = null

  fun start(options: RequestOptions?) {
    val method = options?.method ?: RequestMethod.GET
    val body = options?.body
    require(body == null || (method != RequestMethod.GET && method != RequestMethod.HEAD)) {
      "GET and HEAD requests cannot have a body."
    }
    val headers = options?.headers.orEmpty()
    val upload = when (body) {
      is Variant_ArrayBuffer_String.First -> {
        val buffer = body.value.getBuffer(false)
        val snapshot = ByteArray(buffer.remaining())
        buffer.get(snapshot)
        snapshot
      }
      is Variant_ArrayBuffer_String.Second -> body.value.toByteArray(Charsets.UTF_8)
      null -> null
    }
    val requestHeaders = if (upload != null && headers.keys.none { it.equals("Content-Type", ignoreCase = true) }) {
      val contentType = if (body is Variant_ArrayBuffer_String.Second) "text/plain;charset=UTF-8" else "application/octet-stream"
      headers + ("Content-Type" to contentType)
    } else {
      headers
    }
    val data = RequestData(method, requestHeaders, upload)
    if (requestHeaders.keys.any { it.equals("Authorization", ignoreCase = true) }) authorizedRequest = data
    RuntimeResources.register(this)
    startRequest(url, data)
  }

  private fun startRequest(url: String, data: RequestData) {
    CronetTransport.start(
      { engine ->
        if (!terminal.get()) {
          val builder = engine.newUrlRequestBuilder(url, this, CronetTransport.directExecutor)
          builder.allowDirectExecutor()
          builder.setHttpMethod(data.method.stringValue)
          for ((name, value) in data.headers) {
            builder.addHeader(name, value)
          }
          if (data.upload != null) {
            val provider = UploadDataProviders.create(data.upload)
            builder.setUploadDataProvider(provider, CronetTransport.directExecutor)
          }
          val native = builder.build()
          request = native
          native.start()
          if (terminal.get()) native.cancel()
        }
      },
      ::fail,
    )
  }

  override fun onRedirectReceived(
    request: UrlRequest,
    info: UrlResponseInfo,
    newLocationUrl: String,
  ) {
    redirectCount++
    if (redirectCount > 20) {
      fail(IOException("Too many redirects."))
      request.cancel()
      return
    }
    val current = authorizedRequest
    if (current != null) {
      val next = current.redirected(info.httpStatusCode)
      val source = originOf(info.url)
      val destination = originOf(newLocationUrl)
      if (source == null || source != destination) {
        // Cronet cannot remove an individual request header in followRedirect().
        val headers = next.headers.filterKeys { !it.equals("Authorization", ignoreCase = true) }
        val redirected = next.copy(headers = headers)
        authorizedRequest = null
        this.request = null
        request.cancel()
        startRequest(newLocationUrl, redirected)
        return
      }
      authorizedRequest = next
    }
    request.followRedirect()
  }

  override fun onResponseStarted(request: UrlRequest, info: UrlResponseInfo) {
    authorizedRequest = null
    metadata.complete(info)
    val headers = mutableMapOf<String, String>()
    for (header in info.allHeadersAsList) {
      val name = header.key.lowercase(Locale.ROOT)
      val previous = headers[name]
      headers[name] = if (previous == null) header.value else "$previous, ${header.value}"
    }
    handler.post {
      if (generation != RuntimeResources.generation || terminal.get()) return@post
      RuntimeResources.whenActive {
        val promise = result
        result = null
        if (promise != null && !terminal.get()) {
          val response =
            HybridResponse(
              info.httpStatusCode.toDouble(),
              headers,
              info.url,
              redirectCount > 0,
              this,
            )
          promise.resolve(response)
        }
      }
    }
  }

  suspend fun readBody(): ByteBuffer {
    val info = metadata.await()
    if (reading.compareAndSet(false, true) && !terminal.get()) {
      try {
        val storage = ResponseBytes.forResponse(info)
        bytes = storage
        val target = storage.readTarget()
        val native = checkNotNull(request)
        native.read(target)
      } catch (error: Throwable) {
        fail(error)
        request?.cancel()
      }
    }
    val cached = body.await()
    return cached.asReadOnlyBuffer()
  }

  override fun onReadCompleted(request: UrlRequest, info: UrlResponseInfo, byteBuffer: ByteBuffer) {
    if (terminal.get()) return
    try {
      val storage = checkNotNull(bytes)
      storage.didRead(byteBuffer)
      val target = storage.readTarget()
      request.read(target)
    } catch (error: Throwable) {
      fail(error)
      request.cancel()
    }
  }

  override fun onSucceeded(request: UrlRequest, info: UrlResponseInfo) {
    if (!terminal.compareAndSet(false, true)) return
    try {
      val storage = checkNotNull(bytes)
      val buffer = storage.finish()
      body.complete(buffer)
    } catch (error: Throwable) {
      body.completeExceptionally(error)
    }
    bytes = null
    handler.post { RuntimeResources.unregister(this) }
  }

  override fun onFailed(request: UrlRequest, info: UrlResponseInfo?, error: CronetException) =
    fail(error)

  override fun onCanceled(request: UrlRequest, info: UrlResponseInfo?) {
    if (request === this.request) fail(IOException("The request was canceled."))
  }

  private fun fail(error: Throwable) {
    if (!terminal.compareAndSet(false, true)) return
    metadata.completeExceptionally(error)
    body.completeExceptionally(error)
    handler.post {
      RuntimeResources.unregister(this)
      val promise = result
      result = null
      if (generation == RuntimeResources.generation) promise?.reject(error)
    }
  }

  override fun close() {
    fail(IOException("The response was closed."))
    request?.cancel()
  }
}

private data class RequestData(
  val method: RequestMethod,
  val headers: Map<String, String>,
  val upload: ByteArray?,
) {
  fun redirected(status: Int): RequestData {
    val dropBody = when (status) {
      301, 302 -> method == RequestMethod.POST
      303 -> method != RequestMethod.GET && method != RequestMethod.HEAD
      else -> false
    }
    if (!dropBody) return this
    val redirectedHeaders = headers.filterKeys { name -> name.lowercase(Locale.ROOT) !in requestBodyHeaders }
    return RequestData(RequestMethod.GET, redirectedHeaders, null)
  }

  companion object {
    private val requestBodyHeaders =
      setOf("content-type", "content-encoding", "content-language", "content-location", "content-length")
  }
}

private data class Origin(val scheme: String, val host: String, val port: Int)

private fun originOf(url: String): Origin? {
  val uri = Uri.parse(url)
  val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: return null
  val host = uri.host?.lowercase(Locale.ROOT) ?: return null
  val defaultPort = when (scheme) {
    "http" -> 80
    "https" -> 443
    else -> return null
  }
  val port = uri.port
  return Origin(scheme, host, if (port >= 0) port else defaultPort)
}
