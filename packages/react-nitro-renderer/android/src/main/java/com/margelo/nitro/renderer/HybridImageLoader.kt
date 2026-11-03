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

class HybridImageLoader
private constructor(
  private var load: Callback<() -> Promise<HybridImageSpec>>?,
  private val allowCaching: Boolean,
) : HybridImageLoaderSpec(), AutoCloseable {
  private val handler = createMainHandler()
  private val requests = WeakHashMap<HybridImageViewSpec, Any>()
  private var generation = Any()
  private var cached: HybridImageSpec? = null
  private var loading: Promise<HybridImageSpec>? = null

  init {
    RuntimeResources.register(this)
  }

  private fun onMain(action: () -> Unit) {
    val current = Looper.myLooper()
    if (current === handler.looper) action() else handler.post(action)
  }

  override fun loadImage(): Promise<HybridImageSpec> {
    val callback = checkNotNull(load) { "The image loader is disposed." }
    if (allowCaching) {
      val image = cached
      if (image != null) return Promise.resolved(image)
      val pending = loading
      if (pending != null) return pending
    }
    val result = callback.callSync()
    if (allowCaching) {
      val token = generation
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
    require(forView is NativeImageView) { "Expected an Android native image view." }
    val token = Any()
    requests[forView] = token
    val target = WeakReference(forView)
    val result = loadImage()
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
    require(forView is NativeImageView) { "Expected an Android native image view." }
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
      allowCaching: Boolean,
    ) = HybridImageLoader(loadFunc, allowCaching)
  }
}
