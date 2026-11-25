package com.margelo.nitro.renderer

import android.os.Looper
import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callSync
import com.margelo.nitro.core.createMainHandler
import java.lang.ref.WeakReference
import java.util.WeakHashMap

class HybridImageLoader
private constructor(
  private var load: ((ImageDecodeTarget?) -> Promise<HybridImageSpec>)?,
  internal val usesViewSize: Boolean,
  private val allowCaching: Boolean,
) : HybridImageLoaderSpec(), AutoCloseable {
  private val handler = createMainHandler()
  private val requests = WeakHashMap<HybridImageViewSpec, Any>()
  private var generation = Any()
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

  override fun loadImage(): Promise<HybridImageSpec> = loadImage(null)

  private fun loadImage(target: ImageDecodeTarget?): Promise<HybridImageSpec> {
    val callback = checkNotNull(load) { "The image loader is disposed." }
    if (allowCaching && cachedTarget == target) {
      val image = cached
      if (image != null) return Promise.resolved(image)
      val pending = loading
      if (pending != null) return pending
    }
    val result = callback(target)
    if (allowCaching) {
      val token = Any()
      generation = token
      cachedTarget = target
      cached = null
      loading = result
      result.then { image ->
        onMain {
          if (generation === token) {
            cached = image
            loading = null
          }
        }
      }
      result.catch { onMain { if (generation === token) loading = null } }
    }
    return result
  }

  override fun requestImage(forView: HybridImageViewSpec) {
    val token = Any()
    requests[forView] = token
    val target = WeakReference(forView)
    val size = if (usesViewSize && forView.resizeMode != ResizeMode.CENTER) {
      val view = forView.nativeState.view
      if (view.width <= 0 || view.height <= 0) return
      ImageDecodeTarget(view.width, view.height, forView.resizeMode == ResizeMode.CONTAIN)
    } else null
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
    load = null
  }

  override fun dispose() {
    close()
    super.dispose()
  }

  companion object : HybridImageLoaderSpec.Companion {
    override fun constructor(
      loadFunc: Callback<() -> Promise<HybridImageSpec>>,
      options: ImageLoaderOptions?,
    ): HybridImageLoader {
      val allowCaching = options?.allowCaching ?: true
      return HybridImageLoader({ loadFunc.callSync() }, false, allowCaching)
    }

    override fun fromEncodedData(
      loadData: Callback<() -> Promise<ArrayBuffer>>,
      options: ImageLoaderOptions?,
    ): HybridImageLoader {
      val allowCaching = options?.allowCaching ?: true
      return HybridImageLoader({ target ->
        val bytes = loadData.callSync()
        val decoded = Promise<HybridImageSpec>()
        bytes.then { data ->
          try {
            // JS-owned bytes must be captured on the resolving runtime thread.
            val buffer = data.getBuffer(true)
            val work = Promise.parallel {
              val bitmap = ImageDecoding.encoded(buffer, target)
              HybridImage(bitmap)
            }
            work.then(decoded::resolve)
            work.catch(decoded::reject)
          } catch (error: Throwable) {
            decoded.reject(error)
          }
        }
        bytes.catch(decoded::reject)
        decoded
      }, true, allowCaching)
    }
  }
}
