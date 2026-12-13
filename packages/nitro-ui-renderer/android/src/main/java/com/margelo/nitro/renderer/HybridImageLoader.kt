package com.margelo.nitro.renderer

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
) : HybridImageLoaderSpec(), AutoCloseable {
  private val handler = createMainHandler()
  private val requests = WeakHashMap<HybridImageViewSpec, Any>()
  private var source: Promise<DecodeImage>? = null

  // Two slots coalesce concurrent requests as well as alternating sizes. Only a small
  // bitmap may stay in the older slot so a resize cannot pin a second large photo.
  private class Entry(val target: ImageDecodeTarget?, val result: Promise<HybridImageSpec>) {
    fun matches(size: ImageDecodeTarget?) = target?.matches(size) ?: (size == null)
    var image: HybridImageSpec? = null
    val canRetain: Boolean
      get() {
        val decoded = image ?: return true // Rechecked when the pending request completes.
        return decoded is HybridImage && decoded.hasHeapPixels && decoded.memorySize <= 1024 * 1024
      }
  }

  private var latest: Entry? = null
  private var previous: Entry? = null

  private fun cache(entry: Entry) {
    previous = latest?.takeIf { it.canRetain }
    latest = entry
  }

  private fun lookup(target: ImageDecodeTarget?): Entry? {
    val current = latest
    if (current != null && current.matches(target)) return current
    val older = previous ?: return null
    if (!older.matches(target)) return null
    cache(older)
    return older
  }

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
      is ImageSource.First -> { _ -> source.value }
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

  private fun loadImage(target: ImageDecodeTarget?): Promise<HybridImageSpec> {
    lookup(target)?.let { return it.result }
    val input = loadSource()
    val result = Promise.async {
      val decode = input.await()
      decode(target)
    }
    if (allowCaching) {
      val entry = Entry(target, result)
      cache(entry)
      result.then { image ->
        onMain {
          entry.image = image
          if (previous === entry && !entry.canRetain) previous = null
        }
      }
      result.catch {
        onMain {
          if (latest === entry || previous === entry) {
            if (latest === entry) latest = null
            if (previous === entry) previous = null
            if (source === input) source = null
          }
        }
      }
    }
    return result
  }

  override fun requestImage(forView: HybridImageViewSpec) {
    requestImage(forView, clearOnMiss = false)
  }

  internal fun requestImage(forView: HybridImageViewSpec, clearOnMiss: Boolean) {
    val size = if (forView.decodeSize != ImageDecodeSize.ORIGINAL && forView.resizeMode != ResizeMode.CENTER) {
      val view = forView.nativeState.view
      if (view.width <= 0 || view.height <= 0) {
        cancelRequest(forView)
        if (clearOnMiss) forView.setLoadedImage(null)
        return
      }
      val hardware = forView.androidEnableHardwareBitmap == true
      ImageDecodeTarget(view.width, view.height, forView.resizeMode == ResizeMode.CONTAIN, hardware)
    } else null
    if (RuntimeResources.isActive && allowCaching) {
      val image = lookup(size)?.image
      if (image != null) {
        cancelRequest(forView)
        forView.setLoadedImage(image)
        return
      }
    }
    if (clearOnMiss) forView.setLoadedImage(null)
    val token = Any()
    requests[forView] = token
    val target = WeakReference(forView)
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

  internal fun cancelRequest(forView: HybridImageViewSpec) {
    requests.remove(forView)
  }

  override fun dropImage(forView: HybridImageViewSpec) {
    cancelRequest(forView)
    forView.setLoadedImage(null)
  }

  override fun close() {
    RuntimeResources.unregister(this)
    requests.clear()
    latest = null
    previous = null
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
      return HybridImageLoader(load, allowCaching)
    }
  }
}
