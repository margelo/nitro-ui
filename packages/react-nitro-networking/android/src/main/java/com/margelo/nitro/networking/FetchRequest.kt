package com.margelo.nitro.networking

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

internal class FetchRequest(
  private val url: String,
  private var result: Promise<HybridResponseSpec>?,
) : UrlRequest.Callback(), AutoCloseable {
  private val handler = createMainHandler()
  private val generation = RuntimeResources.generation
  private val terminal = AtomicBoolean(false)
  private val reading = AtomicBoolean(false)
  private val metadata = CompletableDeferred<UrlResponseInfo>()
  private val body = CompletableDeferred<ByteBuffer>()
  @Volatile private var request: UrlRequest? = null
  @Volatile private var bytes: ResponseBytes? = null

  init {
    RuntimeResources.register(this)
  }

  fun start() {
    CronetTransport.start(
      { engine ->
        if (!terminal.get()) {
          val builder = engine.newUrlRequestBuilder(url, this, CronetTransport.directExecutor)
          builder.allowDirectExecutor()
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
    request.followRedirect()
  }

  override fun onResponseStarted(request: UrlRequest, info: UrlResponseInfo) {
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
              info.urlChain.size > 1,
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
    fail(IOException("The request was canceled."))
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
