package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.graphics.RenderNode
import android.graphics.drawable.Drawable
import android.os.Build
import android.view.View
import androidx.annotation.RequiresApi

class HybridNativeBlurTargetView
private constructor(
  override val nativeState: ViewState,
) : HybridNativeBlurTargetViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  companion object : HybridNativeBlurTargetViewSpec.Companion {
    override fun constructor(): HybridNativeBlurTargetView {
      return HybridNativeBlurTargetView(ViewState(BlurTargetGroup(AndroidHost.context)))
    }
  }
}

internal class BlurTargetGroup(context: Context) : NitroViewGroup(context) {
  var drawingRevision: Int = 0
    private set

  override fun onDescendantInvalidated(child: View, target: View) {
    drawingRevision++
    super.onDescendantInvalidated(child, target)
  }

  override fun invalidateDrawable(drawable: Drawable) {
    drawingRevision++
    super.invalidateDrawable(drawable)
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    drawingRevision++
    super.onLayout(changed, l, t, r, b)
  }

  @get:RequiresApi(31)
  val sourceNode: RenderNode by lazy {
    RenderNode("Nitro blur source").apply { setClipToBounds(false) }
  }

  init {
    setWillNotDraw(false)
  }

  override fun draw(canvas: Canvas) {
    if (Build.VERSION.SDK_INT < 31 || !canvas.isHardwareAccelerated || width == 0 || height == 0) {
      super.draw(canvas)
      return
    }
    // Both the original view and the blur use the same display list, including its child nodes.
    val source = sourceNode
    source.setPosition(0, 0, width, height)
    val recording = source.beginRecording()
    try {
      super.draw(recording)
    } finally {
      source.endRecording()
    }
    canvas.drawRenderNode(source)
  }

  override fun onDetachedFromWindow() {
    if (Build.VERSION.SDK_INT >= 31) {
      sourceNode.discardDisplayList()
      invalidate()
    }
    super.onDetachedFromWindow()
  }
}
