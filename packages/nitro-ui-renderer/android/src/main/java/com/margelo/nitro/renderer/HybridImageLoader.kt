package com.margelo.nitro.renderer

import android.content.res.Configuration
import android.os.Looper
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callSync
import com.margelo.nitro.core.createMainHandler
import java.io.File
import java.lang.ref.WeakReference
import java.util.WeakHashMap
import java.util.concurrent.CancellationException
import kotlin.coroutines.resume
import kotlin.coroutines.suspendCoroutine

private class DecodeImage(val cachedFile: Boolean = false, val run: (ImageDecodeTarget?) -> HybridImageSpec)

class HybridImageLoader
private constructor(
  private var load: Callback<() -> Promise<ImageSource>>?,
  private val allowCaching: Boolean,
  private val cacheKey: String?,
) : HybridImageLoaderSpec(), AutoCloseable {
  private val handler = createMainHandler()
  private val requests = WeakHashMap<HybridImageViewSpec, Any>()
  private var generation = Any()
  private var source: Promise<DecodeImage>? = null
  private var cachedTarget: ImageDecodeTarget? = null
  private var cached: HybridImageSpec? = null
  private var loading: Promise<HybridImageSpec>? = null

  /** Settles [source] once. Until then, losing the last view cancels it. */
  private inner class PendingSource(val promise: Promise<DecodeImage>, val generation: Int) {
    var done = false
    var onCancel: (() -> Unit)? = null

    fun resolve(value: DecodeImage) {
      if (done) return
      done = true
      pendingSources.remove(this)
      onCancel = null
      promise.resolve(value)
    }

    fun reject(error: Throwable) {
      if (done) return
      done = true
      pendingSources.remove(this)
      onCancel = null
      promise.reject(error)
    }

    fun cancel() {
      if (done) return
      onCancel?.invoke()
      reject(CancellationException("The image is no longer shown."))
    }
  }

  private val pendingSources = mutableSetOf<PendingSource>()

  /** `loadImage()` calls in flight. */
  private var exports = 0

  init {
    RuntimeResources.register(this)
  }

  private fun onMain(action: () -> Unit) {
    val current = Looper.myLooper()
    if (current === handler.looper) action() else handler.post(action)
  }

  private fun loadSource(skipDisk: Boolean = false): Promise<DecodeImage> {
    source?.let { return it }
    val result = Promise<DecodeImage>()
    val settle = PendingSource(result, ImageDiskCache.generation)
    pendingSources.add(settle)
    if (allowCaching) source = result
    val key = cacheKey
    if (key != null && !skipDisk) {
      ImageDiskCache.lookup(key) { file ->
        if (settle.done) return@lookup
        if (file != null) settle.resolve(fileDecoder(file, cached = true)) else callLoad(settle, key)
      }
    } else {
      callLoad(settle, key)
    }
    return result
  }

  private fun callLoad(settle: PendingSource, key: String?) {
    val callback = load
    if (callback == null) {
      settle.reject(IllegalStateException("The image loader is disposed."))
      return
    }
    val input = try {
      callback.callSync()
    } catch (error: Throwable) {
      settle.reject(error)
      return
    }
    input.then { value ->
      try {
        when (value) {
          is ImageSource.Fourth -> onMain { download(settle, value.value, key) }
          is ImageSource.Second -> {
            // Capture JS-owned bytes on the runtime thread before dispatching the decode.
            val buffer = value.value.getBuffer(true)
            onMain {
              if (settle.done) return@onMain
              if (key != null) ImageDiskCache.store(buffer, key, settle.generation)
              settle.resolve(DecodeImage { target -> HybridImage(ImageDecoding.encoded(buffer, target)) })
            }
          }
          is ImageSource.First -> onMain { settle.resolve(DecodeImage { _ -> value.value }) }
          is ImageSource.Third -> onMain {
            val context = AndroidHost.context.applicationContext
            val name = value.value.resourceName
            settle.resolve(DecodeImage { target -> ImageDecoding.resourceImage(context, name, target) })
          }
        }
      } catch (error: Throwable) {
        onMain { settle.reject(error) }
      }
    }
    input.catch { error -> onMain { settle.reject(error) } }
  }

  private fun download(settle: PendingSource, image: RemoteImage, key: String?) {
    if (settle.done) return
    val token = ImageDownloads.fetch(image, key, settle.generation) { result ->
      result.fold(
        onSuccess = { downloaded ->
          when (downloaded) {
            is ImageDownloads.Result.Cached -> settle.resolve(fileDecoder(downloaded.file, cached = true))
            is ImageDownloads.Result.Bytes -> {
              val bytes = downloaded.bytes
              settle.resolve(DecodeImage { target -> HybridImage(ImageDecoding.bytes(bytes, target)) })
            }
          }
        },
        onFailure = settle::reject,
      )
    }
    settle.onCancel = { ImageDownloads.cancel(token) }
  }

  private fun fileDecoder(file: File, cached: Boolean) =
    DecodeImage(cached) { target -> HybridImage(ImageDecoding.file(file.path, target)) }

  private fun cancelPendingSources() {
    if (pendingSources.isEmpty()) return
    val current = pendingSources.toList()
    source = null
    loading = null
    generation = Any()
    for (pending in current) pending.cancel()
  }

  private fun cancelIfUnused() {
    if (requests.isEmpty() && exports == 0) cancelPendingSources()
  }

  override fun loadImage(): Promise<HybridImageSpec> {
    val result = Promise<HybridImageSpec>()
    onMain {
      exports++
      val image = loadImage(null)
      val finish = {
        onMain {
          exports--
          cancelIfUnused()
        }
      }
      image.then {
        finish()
        result.resolve(it)
      }
      image.catch {
        finish()
        result.reject(it)
      }
    }
    return result
  }

  private fun memoryKey(target: ImageDecodeTarget?): ImageMemoryKey? {
    val key = cacheKey ?: return null
    val resources = AndroidHost.context.resources
    val configuration = Configuration(resources.configuration)
    return ImageMemoryKey(key, target, configuration)
  }

  private fun loadImage(target: ImageDecodeTarget?): Promise<HybridImageSpec> {
    val key = memoryKey(target)
    if (key != null) {
      val image = ImageMemoryCache.image(key)
      if (image != null) return Promise.resolved(image)
    }
    if (allowCaching && cachedTarget == target) {
      val image = cached
      if (image != null) return Promise.resolved(image)
      val pending = loading
      if (pending != null) return pending
    }
    val memoryGeneration = ImageMemoryCache.generation
    val input = loadSource()
    val result = Promise.async {
      val decode = input.await()
      try {
        decode.run(target)
      } catch (error: Exception) {
        val key = cacheKey
        if (!decode.cachedFile || key == null) throw error
        // A cached file that doesn't decode is deleted and fetched again, once.
        val retry = suspendCoroutine { continuation ->
          onMain {
            ImageDiskCache.remove(key)
            if (source === input) source = null
            continuation.resume(loadSource(skipDisk = true))
          }
        }
        retry.await().run(target)
      }
    }
    if (allowCaching) {
      val token = Any()
      generation = token
      cachedTarget = target
      cached = null
      loading = result
      result.then { image ->
        onMain {
          if (key != null && memoryGeneration == ImageMemoryCache.generation) ImageMemoryCache.insert(image, key)
          if (generation === token) {
            if (key == null) cached = image else source = null
            loading = null
          }
        }
      }
      result.catch {
        onMain {
          if (generation === token) {
            loading = null
            source = null
          }
        }
      }
    }
    return result
  }

  override fun requestImage(forView: HybridImageViewSpec) {
    val token = Any()
    requests[forView] = token
    val target = WeakReference(forView)
    val size = if (forView.decodeSize != ImageDecodeSize.ORIGINAL && forView.resizeMode != ResizeMode.CENTER) {
      val view = forView.nativeState.view
      if (view.width <= 0 || view.height <= 0) return
      ImageDecodeTarget(view.width, view.height, forView.resizeMode == ResizeMode.CONTAIN)
    } else null
    val key = memoryKey(size)
    if (key != null) {
      val image = ImageMemoryCache.image(key)
      if (image != null) {
        forView.setLoadedImage(image)
        return
      }
    }
    val result = loadImage(size)
    result.then { image ->
      onMain {
        RuntimeResources.whenActive {
          val view = target.get()
          if (view != null && requests[view] === token) view.setLoadedImage(image)
        }
      }
    }
    result.catch { error ->
      onMain {
        RuntimeResources.whenActive {
          val view = target.get()
          if (view != null && requests[view] === token)
            GlobalErrorHandler.reportError(ErrorSource.UI_CALLBACK, error)
        }
      }
    }
  }

  override fun dropImage(forView: HybridImageViewSpec) {
    requests.remove(forView)
    forView.setLoadedImage(null)
    cancelIfUnused()
  }

  override fun close() {
    RuntimeResources.unregister(this)
    generation = Any()
    requests.clear()
    cancelPendingSources()
    cached = null
    loading = null
    source = null
    load = null
  }

  override fun dispose() {
    close()
    super.dispose()
  }

  companion object : HybridImageLoaderSpec.Companion {
    override fun constructor(
      load: Callback<() -> Promise<ImageSource>>,
      options: ImageLoaderOptions?,
    ): HybridImageLoader {
      val allowCaching = options?.allowCaching ?: true
      val cacheKey = if (allowCaching) options?.cacheKey else null
      return HybridImageLoader(load, allowCaching, cacheKey)
    }
  }
}
