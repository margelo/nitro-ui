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
import java.lang.ref.WeakReference
import java.util.WeakHashMap

private typealias DecodeImage = (ImageDecodeTarget?) -> HybridImageSpec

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

  init {
    RuntimeResources.register(this)
  }

  private fun onMain(action: () -> Unit) {
    val current = Looper.myLooper()
    if (current === handler.looper) action() else handler.post(action)
  }

  private fun loadSource(): Promise<DecodeImage> {
    source?.let { return it }
    val callback = checkNotNull(load) { "The image loader is disposed." }
    val input = callback.callSync()
    val result = Promise<DecodeImage>()
    if (allowCaching) source = result
    input.then { value ->
      try {
        val decode = decoder(value)
        result.resolve(decode)
      } catch (error: Throwable) {
        result.reject(error)
      }
    }
    input.catch(result::reject)
    return result
  }

  private fun decoder(source: ImageSource): DecodeImage {
    return when (source) {
      is ImageSource.First -> {
        if (cacheKey != null) this.source = null
        { _ -> source.value }
      }
      is ImageSource.Second -> {
        // Capture JS-owned bytes on the runtime thread before dispatching the decode.
        val buffer = source.value.getBuffer(true)
        val decode: DecodeImage = { target ->
          val bitmap = ImageDecoding.encoded(buffer, target)
          HybridImage(bitmap)
        }
        decode
      }
      is ImageSource.Third -> {
        val context = AndroidHost.context.applicationContext
        val name = source.value.resourceName
        { target: ImageDecodeTarget? -> ImageDecoding.resourceImage(context, name, target) }
      }
    }
  }

  override fun loadImage(): Promise<HybridImageSpec> = loadImage(null)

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
    val input = loadSource()
    val result = Promise.async {
      val decode = input.await()
      decode(target)
    }
    if (allowCaching) {
      val token = Any()
      generation = token
      cachedTarget = target
      cached = null
      loading = result
      result.then { image ->
        onMain {
          if (key != null) ImageMemoryCache.insert(image, key)
          if (generation === token) {
            if (key == null) cached = image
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
  }

  override fun close() {
    RuntimeResources.unregister(this)
    generation = Any()
    requests.clear()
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
