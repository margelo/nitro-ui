package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Path
import android.graphics.RectF
import android.graphics.RenderNode
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import androidx.annotation.RequiresApi
import java.lang.ref.WeakReference
import kotlin.math.ceil

class HybridNativeBlurView
private constructor(
  override val nativeState: ViewState,
  private val blurView: BlurGroup,
) : HybridNativeBlurViewSpec(), NativeView, ViewOperations by nativeState {
  override var material: BlurMaterial? = BlurMaterial.SYSTEMMATERIAL

  override fun setAndroidBlur(target: HybridNativeBlurTargetViewSpec?, radii: BlurRadii?) {
    val source = (target as? HybridNativeBlurTargetView)?.nativeState?.view as? BlurTargetGroup
    blurView.setBlur(source, radii)
  }

  init {
    nativeState.bind(this)
  }

  companion object : HybridNativeBlurViewSpec.Companion {
    override fun constructor(): HybridNativeBlurView {
      val view = BlurGroup(AndroidHost.context)
      return HybridNativeBlurView(ViewState(view), view)
    }
  }
}

private class BlurGroup(context: Context) : NitroViewGroup(context) {
  private var target: WeakReference<BlurTargetGroup>? = null
  private var radii: BlurRadii? = null
  private var hardware: HardwareBackdropRenderer? = null
  private var legacy: LegacyBackdropRenderer? = null
  private var observer: ViewTreeObserver? = null
  private val clip = Path()
  private val bounds = RectF()
  private val preDraw = ViewTreeObserver.OnPreDrawListener {
    val source = findSource()
    val options = parameters()
    when {
      source == null || options == null -> {
        val cleared = legacy?.clear() == true
        val removedSource = Build.VERSION.SDK_INT >= 31 && hardware?.updateSource(null, this) == true
        if (cleared || removedSource) invalidate()
      }
      Build.VERSION.SDK_INT >= 31 && options.usesHardware -> {
        val backdrop = hardware ?: HardwareBackdropRenderer().also { hardware = it }
        if (backdrop.updateSource(source, this)) invalidate()
      }
      else -> {
        val backdrop = legacy ?: LegacyBackdropRenderer().also { legacy = it }
        backdrop.update(source, this, options)
      }
    }
    true
  }

  init {
    setWillNotDraw(false)
  }

  fun setBlur(source: BlurTargetGroup?, options: BlurRadii?) {
    if (target?.get() === source && radii == options) return
    target = source?.let { WeakReference(it) }
    radii = options
    legacy?.clear()
    hardware = null
    updateObserver()
    invalidate()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    updateObserver()
  }

  override fun onDetachedFromWindow() {
    stopObserving()
    hardware = null
    legacy = null
    super.onDetachedFromWindow()
  }

  override fun draw(canvas: Canvas) {
    val options = parameters()
    val source = if (options != null) findSource() else null
    if (source != null && options != null) {
      val save = canvas.save()
      clipBackdrop(canvas)
      if (Build.VERSION.SDK_INT >= 31 && options.usesHardware && canvas.isHardwareAccelerated) {
        val backdrop = hardware ?: HardwareBackdropRenderer().also { hardware = it }
        backdrop.updateSource(source, this)
        backdrop.draw(canvas, source, options)
      } else {
        legacy?.draw(canvas, options)
      }
      canvas.restoreToCount(save)
    }
    super.draw(canvas)
  }

  private fun parameters(): BackdropParameters? {
    val options = radii ?: return null
    if (width <= 0 || height <= 0) return null
    val density = (tag as ViewState).density
    val start = (options.startRadius * density).coerceIn(0.0, 150.0).toFloat()
    val end = (options.endRadius * density).coerceIn(0.0, 150.0).toFloat()
    if (start == 0f && end == 0f) return null
    return BackdropParameters(options.axis, start, end, width, height)
  }

  private fun clipBackdrop(canvas: Canvas) {
    bounds.set(0f, 0f, width.toFloat(), height.toFloat())
    val state = tag as ViewState
    if (state.clipsToBounds && state.cornerPixels.any { it > 0f }) {
      clip.rewind()
      clip.addRoundRect(bounds, state.cornerPixels, Path.Direction.CW)
      canvas.clipPath(clip)
    } else {
      canvas.clipRect(bounds)
    }
  }

  private fun findSource(): BlurTargetGroup? {
    val source = target?.get() ?: return null
    val group = parent as? ViewGroup ?: return null
    if (source.parent !== group || !source.isShown || source.alpha <= 0f || source.width == 0 || source.height == 0) return null
    // The source must have drawn earlier and cannot contain this blur, which would form a display-list cycle.
    if (source.z > z || group.indexOfChild(source) >= group.indexOfChild(this)) return null
    return source
  }

  private fun updateObserver() {
    val options = radii
    if (!isAttachedToWindow || target?.get() == null || options == null || options.startRadius == 0.0 && options.endRadius == 0.0) {
      stopObserving()
      return
    }
    if (observer != null) return
    val current = viewTreeObserver
    current.addOnPreDrawListener(preDraw)
    observer = current
  }

  private fun stopObserving() {
    observer?.takeIf { it.isAlive }?.removeOnPreDrawListener(preDraw)
    observer = null
  }
}

internal data class BackdropParameters(val axis: BlurAxis, val start: Float, val end: Float, val width: Int, val height: Int) {
  val maximumRadius: Float get() = maxOf(start, end)
  val usesHardware: Boolean get() = Build.VERSION.SDK_INT >= 33 || Build.VERSION.SDK_INT >= 31 && start == end
}

internal fun backdropTransform(source: BlurTargetGroup, blur: View, result: Matrix, inverse: Matrix): Boolean {
  if (!blur.matrix.invert(inverse)) return false
  result.setTranslate((source.left - blur.left).toFloat(), (source.top - blur.top).toFloat())
  result.preConcat(source.matrix)
  result.postConcat(inverse)
  return true
}

@RequiresApi(31)
private class HardwareBackdropRenderer {
  private val node = RenderNode("Nitro blurred backdrop")
  private val sourceToBlur = Matrix()
  private val nextTransform = Matrix()
  private val inverse = Matrix()
  private var sourceAlpha = 0f
  private var sourceRevision = 0
  private var lastSource: RenderNode? = null
  private var parameters: BackdropParameters? = null
  private var needsRecording = true

  fun updateSource(source: BlurTargetGroup?, blur: BlurGroup): Boolean {
    if (source == null) {
      val hadSource = lastSource != null
      lastSource = null
      if (hadSource) node.discardDisplayList()
      return hadSource
    }
    val alpha = source.alpha
    if (!backdropTransform(source, blur, nextTransform, inverse)) return updateSource(null, blur)
    val sourceNode = source.sourceNode
    val changed = sourceRevision != source.drawingRevision
    sourceRevision = source.drawingRevision
    if (lastSource === sourceNode && sourceAlpha == alpha && sourceToBlur == nextTransform) return changed
    lastSource = sourceNode
    sourceAlpha = alpha
    sourceToBlur.set(nextTransform)
    needsRecording = true
    return true
  }

  fun draw(canvas: Canvas, target: BlurTargetGroup, next: BackdropParameters) {
    val source = target.sourceNode
    if (lastSource !== source || !source.hasDisplayList()) return

    val ratio = when {
      next.maximumRadius >= 36f -> 4f
      next.maximumRadius >= 12f -> 2f
      else -> 1f
    }
    val padding = ceil(next.maximumRadius * 2f / ratio).toInt()
    if (parameters != next) {
      val width = ceil(next.width / ratio).toInt()
      val height = ceil(next.height / ratio).toInt()
      node.setPosition(0, 0, width + padding * 2, height + padding * 2)
      node.setRenderEffect(createBackdropEffect(next.axis, next.start / ratio, next.end / ratio, padding, width, height))
      parameters = next
      needsRecording = true
    }

    if (needsRecording || !node.hasDisplayList()) {
      val recording = node.beginRecording()
      try {
        recording.translate(padding.toFloat(), padding.toFloat())
        recording.scale(1f / ratio, 1f / ratio)
        recording.concat(sourceToBlur)
        val opacityLayer = if (sourceAlpha < 1f) {
          recording.saveLayerAlpha(0f, 0f, target.width.toFloat(), target.height.toFloat(), (sourceAlpha * 255).toInt())
        } else 0
        recording.drawRenderNode(source)
        if (opacityLayer != 0) recording.restoreToCount(opacityLayer)
      } finally {
        node.endRecording()
      }
      needsRecording = false
    }

    val save = canvas.save()
    canvas.scale(ratio, ratio)
    canvas.translate(-padding.toFloat(), -padding.toFloat())
    canvas.drawRenderNode(node)
    canvas.restoreToCount(save)
  }
}
