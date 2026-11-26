package com.margelo.nitro.camera.views

import android.view.SurfaceHolder
import android.view.SurfaceView
import com.margelo.nitro.camera.HybridFrameRendererSpec
import com.margelo.nitro.camera.HybridFrameRendererViewSpec
import com.margelo.nitro.camera.public.NativeFrameRenderer
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState

class HybridFrameRendererView private constructor(
  private val surfaceView: SurfaceView,
  override val nativeState: ViewState,
) : HybridFrameRendererViewSpec(),
  NativeView,
  ViewOperations by nativeState,
  SurfaceHolder.Callback {
  init {
    nativeState.bind(this)
    surfaceView.holder.addCallback(this)
  }

  override var renderer: HybridFrameRendererSpec? = null
    set(value) {
      // Disconnect old Renderer
      val oldRenderer = field as? NativeFrameRenderer
      oldRenderer?.disconnectSurface()

      // Maybe connect new Renderer
      if (surfaceView.holder.surface?.isValid == true) {
        val newRenderer = value as? NativeFrameRenderer
        newRenderer?.connectSurface(surfaceView.holder.surface)
      }
      field = value
    }

  override fun surfaceChanged(
    surfaceHolder: SurfaceHolder,
    width: Int,
    height: Int,
    format: Int,
  ) {
    val nativeRenderer =
      renderer as? NativeFrameRenderer
        ?: return
    nativeRenderer.connectSurface(surfaceHolder.surface)
  }

  override fun surfaceCreated(surfaceHolder: SurfaceHolder) {
    val nativeRenderer =
      renderer as? NativeFrameRenderer
        ?: return
    nativeRenderer.connectSurface(surfaceHolder.surface)
  }

  override fun surfaceDestroyed(surfaceHolder: SurfaceHolder) {
    val nativeRenderer =
      renderer as? NativeFrameRenderer
        ?: return
    nativeRenderer.disconnectSurface()
  }

  companion object : HybridFrameRendererViewSpec.Companion {
    override fun constructor(): HybridFrameRendererView {
      val surfaceView = SurfaceView(AndroidHost.context)
      return HybridFrameRendererView(surfaceView, ViewState(surfaceView))
    }
  }
}
