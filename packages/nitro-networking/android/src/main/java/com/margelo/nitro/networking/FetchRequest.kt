package com.margelo.nitro.networking

import android.content.ContentResolver
import android.net.Uri
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.createMainHandler
import java.io.IOException
import java.nio.ByteBuffer
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.asExecutor
import org.chromium.net.CronetEngine
import org.chromium.net.CronetException
import org.chromium.net.UrlRequest
import org.chromium.net.UrlResponseInfo
import org.chromium.net.apihelpers.RedirectHandlers
import org.chromium.net.apihelpers.UploadDataProviders
import org.chromium.net.apihelpers.UrlRequestCallbacks

internal class FetchRequest(
  private val url: String,
  private var result: Promise<HybridResponseSpec>?,
  private val contentResolver: ContentResolver,
) : UrlRequest.Callback(), AutoCloseable {
  private var credentialedRequest: RequestData? = null
  private var cancellation: HybridFetchCancellation? = null
  private var redirectCount = 0
  private val handler = createMainHandler()
  private val generation = RuntimeResources.generation
  private val terminal = AtomicBoolean(false)
  // Null until the first body method; true when streaming. Changes under lock.
  private val mode = AtomicReference<Boolean?>(null)
  private val body = CompletableDeferred<ByteBuffer>()
  private val lock = Any()
  private var chunkReader: ((Result<ByteBuffer?>) -> Unit)? = null
  private var streamEnd: Result<ByteBuffer?>? = null
  private var finishedBody: ByteBuffer? = null
  private var paused = false
  private var readingIntoAccumulator = false
  @Volatile private var request: UrlRequest? = null
  @Volatile private var bytes: ResponseBytes? = null

  fun start(options: RequestOptions?, cancellation: HybridFetchCancellation?) {
    val method = options?.method ?: RequestMethod.GET
    val body = options?.body
    val form = options?.bodyFormData
    require((body == null && form == null) || (method != RequestMethod.GET && method != RequestMethod.HEAD)) {
      "GET and HEAD requests cannot have a body."
    }
    RuntimeResources.register(this)
    if (cancellation != null && !cancellation.attach(this)) {
      close()
      return
    }
    this.cancellation = cancellation
    val headers = options?.headers.orEmpty()
    if (form != null) {
      val multipart = MultipartBody(form)
      CronetTransport.start(
        { engine ->
          if (!terminal.get()) {
            val (upload, contentType) = multipart.encode(contentResolver) { uri -> readRemoteFile(engine, uri) }
            val requestHeaders = headers.filterKeys { !it.equals("Content-Type", ignoreCase = true) }
            val headersWithBoundary = requestHeaders + ("Content-Type" to contentType)
            val data = RequestData(method, headersWithBoundary, upload)
            startRequest(engine, url, data)
          }
        },
        ::fail,
        Dispatchers.IO.asExecutor(),
      )
      return
    }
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
    CronetTransport.start({ engine -> startRequest(engine, url, data) }, ::fail)
  }

  private fun startRequest(engine: CronetEngine, url: String, data: RequestData) {
    if (terminal.get()) return
    if (data.headers.keys.any { it.lowercase(Locale.ROOT) in credentialHeaders }) credentialedRequest = data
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

  private fun readRemoteFile(engine: CronetEngine, uri: String): ByteArray {
    val redirects = RedirectHandlers.alwaysFollow()
    val download = UrlRequestCallbacks.forByteArrayBody(redirects)
    val builder = engine.newUrlRequestBuilder(uri, download.callback, CronetTransport.directExecutor)
    builder.allowDirectExecutor()
    val native = builder.build()
    request = native
    native.start()
    if (terminal.get()) native.cancel()
    val response = download.future.get()
    val status = response.urlResponseInfo.httpStatusCode
    if (status !in 200..299) throw IOException("Could not read FormData file (HTTP $status): $uri")
    return checkNotNull(response.responseBody)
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
    val current = credentialedRequest
    if (current != null) {
      val next = current.redirected(info.httpStatusCode)
      val source = originOf(info.url)
      val destination = originOf(newLocationUrl)
      if (source == null || source != destination) {
        // Cronet cannot remove an individual request header in followRedirect().
        val headers = next.headers.filterKeys { it.lowercase(Locale.ROOT) !in credentialHeaders }
        val redirected = next.copy(headers = headers)
        credentialedRequest = null
        this.request = null
        request.cancel()
        CronetTransport.start({ engine -> startRequest(engine, newLocationUrl, redirected) }, ::fail)
        return
      }
      credentialedRequest = next
    }
    request.followRedirect()
  }

  override fun onResponseStarted(request: UrlRequest, info: UrlResponseInfo) {
    credentialedRequest = null
    // Reads the body right away, as URLSession does, so an unread body does not hold its pooled connection.
    try {
      bytes = ResponseBytes.forResponse(info)
    } catch (error: Throwable) {
      fail(error)
      request.cancel()
      return
    }
    readNext()
    // The body may finish downloading before this runs, so only a rejection, which clears result, cancels it.
    handler.post {
      if (generation != RuntimeResources.generation) return@post
      RuntimeResources.whenActive {
        val promise = result
        if (promise != null) {
          result = null
          val response =
            HybridResponse(
              info.httpStatusCode.toDouble(),
              info.allHeadersAsList,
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
    synchronized(lock) { mode.compareAndSet(null, false) }
    check(mode.get() == false) { "The response body is being streamed." }
    val cached = body.await()
    return cached.asReadOnlyBuffer()
  }

  /** Replies with the bytes received since the previous call, or null once the body ends. Streamed bytes are not retained. */
  fun readChunk(reply: (Result<ByteBuffer?>) -> Unit) {
    var resume = false
    val result = synchronized(lock) {
      // Later reads go through the scratch buffer, so received bytes can be taken while Cronet reads.
      if (mode.compareAndSet(null, true)) bytes?.streaming = true
      check(mode.get() == true) { "The response body has already been read." }
      val storage = bytes
      val finished = finishedBody
      when {
        finished != null -> {
          finishedBody = null
          Result.success(finished)
        }
        storage != null && !storage.isEmpty && !readingIntoAccumulator -> {
          resume = paused
          paused = false
          Result.success(storage.take())
        }
        streamEnd != null -> streamEnd
        chunkReader != null -> Result.failure(IllegalStateException("The response body is already being read."))
        else -> {
          chunkReader = reply
          null
        }
      }
    }
    if (resume) readNext()
    if (result != null) reply(result)
  }

  private fun readNext() {
    if (terminal.get()) return
    try {
      val storage = checkNotNull(bytes)
      val target = synchronized(lock) {
        val target = storage.readTarget()
        readingIntoAccumulator = storage.isAccumulator(target)
        target
      }
      checkNotNull(request).read(target)
    } catch (error: Throwable) {
      fail(error)
      request?.cancel()
    }
  }

  override fun onReadCompleted(request: UrlRequest, info: UrlResponseInfo, byteBuffer: ByteBuffer) {
    if (terminal.get()) return
    try {
      val storage = checkNotNull(bytes)
      var chunk: ByteBuffer? = null
      var pause = false
      val reader = synchronized(lock) {
        readingIntoAccumulator = false
        storage.didRead(byteBuffer)
        val reader = chunkReader
        if (reader != null && !storage.isEmpty) {
          chunkReader = null
          chunk = storage.take()
        }
        // Stops reading while JavaScript falls behind; readChunk resumes once it takes the bytes.
        pause = mode.get() == true && storage.size >= STREAM_BUFFER_LIMIT
        paused = pause
        reader.takeIf { chunk != null }
      }
      reader?.invoke(Result.success(chunk))
      if (!pause) readNext()
    } catch (error: Throwable) {
      fail(error)
      request.cancel()
    }
  }

  override fun onSucceeded(request: UrlRequest, info: UrlResponseInfo) {
    if (!terminal.compareAndSet(false, true)) return
    synchronized(lock) {
      if (mode.get() == true) {
        body.completeExceptionally(IllegalStateException("The response body was streamed."))
      } else {
        try {
          val finished = checkNotNull(bytes).finish()
          body.complete(finished)
          // A first readChunk after the download finished receives the whole body.
          if (mode.get() == null && finished.hasRemaining()) finishedBody = finished.slice()
        } catch (error: Throwable) {
          body.completeExceptionally(error)
        }
        bytes = null
      }
    }
    endStream(Result.success(null))
    handler.post { unregister() }
  }

  private fun endStream(end: Result<ByteBuffer?>) {
    var delivery = end
    val reader = synchronized(lock) {
      streamEnd = end
      val pending = chunkReader
      chunkReader = null
      if (end.isSuccess) {
        // Cronet can reach EOF without calling onReadCompleted for the read into the accumulator.
        readingIntoAccumulator = false
        val storage = bytes
        if (pending != null && storage != null && !storage.isEmpty) {
          delivery = runCatching {
            val finished = storage.finish()
            finished.slice()
          }
          if (delivery.isFailure) streamEnd = delivery
          bytes = null
        }
      }
      pending
    } ?: return
    if (delivery.isSuccess) {
      reader(delivery)
    } else {
      handler.post { if (generation == RuntimeResources.generation) reader(delivery) }
    }
  }

  override fun onFailed(request: UrlRequest, info: UrlResponseInfo?, error: CronetException) =
    fail(error)

  override fun onCanceled(request: UrlRequest, info: UrlResponseInfo?) {
    if (request === this.request) fail(IOException("The request was canceled."))
  }

  private fun fail(error: Throwable) {
    if (!terminal.compareAndSet(false, true)) return
    reject(error)
  }

  private fun reject(error: Throwable) {
    body.completeExceptionally(error)
    endStream(Result.failure(error))
    handler.post {
      unregister()
      val promise = result
      result = null
      if (generation == RuntimeResources.generation) promise?.reject(error)
    }
  }

  private fun unregister() {
    cancellation?.detach(this)
    cancellation = null
    RuntimeResources.unregister(this)
  }

  override fun close() {
    if (!terminal.compareAndSet(false, true)) return
    reject(IOException("The response was closed."))
    request?.cancel()
  }
}

private const val STREAM_BUFFER_LIMIT = 1024 * 1024

/** Removed from requests that a redirect sends to another origin. */
private val credentialHeaders = setOf("authorization", "cookie")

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
