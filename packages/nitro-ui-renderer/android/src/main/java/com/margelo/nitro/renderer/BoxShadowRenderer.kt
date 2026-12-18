package com.margelo.nitro.renderer

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.Shader
import android.view.View
import android.view.ViewGroup
import androidx.annotation.RequiresApi
import java.lang.ref.WeakReference
import kotlin.math.ceil

@RequiresApi(31)
internal class BoxShadowRenderer(
  private val options: Array<BoxShadowOptions>,
  private val useRenderEffectForOutsets: Boolean,
) {
  val visualBounds = RectF()
  private val alphaBounds = RectF()
  private val outsetClipBounds = RectF()
  private val childBounds = ArrayList<RectF>()
  private val outsets = ArrayList<RenderNode>()
  private val insets = ArrayList<RenderNode>()
  private var windowRoot: WeakReference<View>? = null
  private var width = -1
  private var height = -1
  private var border = -1
  private var corners: FloatArray? = null
  private var density = 0f
  private var borderPath = Path()
  private var paddingPath = Path()

  fun matches(next: Array<BoxShadowOptions>, renderEffectForOutsets: Boolean): Boolean {
    return useRenderEffectForOutsets == renderEffectForOutsets && options.contentEquals(next)
  }

  init {
    for (shadow in options) {
      require(shadow.blurRadius >= 0.0) { "Box shadow blurRadius must be nonnegative." }
      shadowPixels(shadow.offsetX, 1f)
      shadowPixels(shadow.offsetY, 1f)
      shadowPixels(shadow.blurRadius, 1f)
      shadowPixels(shadow.spreadDistance, 1f)
      ViewState.colorToArgb(shadow.color)
    }
  }

  fun update(w: Int, h: Int, state: ViewState) {
    val root = state.view.rootView
    update(w, h, root, state.borderPixels, state.cornerPixels, state.density)
  }

  fun update(w: Int, h: Int, root: View, edge: Int, radii: FloatArray, scale: Float) {
    val sameRoot = useRenderEffectForOutsets || windowRoot?.get() === root
    val unchanged = sameRoot && w == width && h == height && edge == border && corners === radii && density == scale
    if (unchanged && hasDisplayLists()) return
    if (!sameRoot) windowRoot = WeakReference(root)
    width = w
    height = h
    border = edge
    corners = radii
    density = scale
    outsets.clear()
    insets.clear()
    visualBounds.set(0f, 0f, w.toFloat(), h.toFloat())
    if (w == 0 || h == 0) return

    val bounds = RectF(0f, 0f, w.toFloat(), h.toFloat())
    val outerRadii = fitRadii(bounds.width(), bounds.height(), radii)
    borderPath = roundedPath(bounds, outerRadii)
    val padding = RectF(bounds)
    padding.inset(edge.toFloat(), edge.toFloat())
    val innerRadii = FloatArray(8) { (outerRadii[it] - edge).coerceAtLeast(0f) }
    paddingPath = roundedPath(padding, innerRadii)

    for (index in options.indices.reversed()) {
      val shadow = options[index]
      if (shadow.inset) {
        if (!padding.isEmpty) record(root, shadow, padding, innerRadii, insets)
      } else {
        record(root, shadow, bounds, outerRadii, outsets)
      }
    }
    if (useRenderEffectForOutsets == false) {
      // RenderNode rounds mask bounds outward. Keep the extra clip outside its coverage.
      outsetClipBounds.set(visualBounds)
      outsetClipBounds.inset(-2f, -2f)
    }
  }

  // Android can discard the display lists of these nodes, for example while the app is in the background.
  private fun hasDisplayLists(): Boolean = outsets.all { it.hasDisplayList() } && insets.all { it.hasDisplayList() }

  private fun record(
    root: View,
    shadow: BoxShadowOptions,
    bounds: RectF,
    radii: FloatArray,
    nodes: MutableList<RenderNode>,
  ) {
    val spread = shadowPixels(shadow.spreadDistance, density)
    val outset = if (shadow.inset) -spread else spread
    val silhouette = RectF(bounds)
    silhouette.inset(-outset, -outset)
    val dx = shadowPixels(shadow.offsetX, density)
    val dy = shadowPixels(shadow.offsetY, density)
    silhouette.offset(dx, dy)
    if (!shadow.inset && silhouette.isEmpty) return

    val expandedRadii = FloatArray(8) { spreadRadius(radii[it], outset) }
    val sigma = shadowPixels(shadow.blurRadius, density) / 2f
    val margin = ceil(4f * sigma)
    val effectBounds = if (shadow.inset) RectF(bounds) else RectF(silhouette)
    effectBounds.inset(-margin, -margin)
    val pixels = Rect()
    effectBounds.roundOut(pixels)
    if (!shadow.inset) visualBounds.union(effectBounds)
    val node = RenderNode("Box shadow")
    node.setPosition(pixels)
    val blur = androidBlurRadius(sigma)
    val color = ViewState.colorToArgb(shadow.color)
    if (!shadow.inset && !useRenderEffectForOutsets) {
      val fittedRadii = fitRadii(silhouette.width(), silhouette.height(), expandedRadii)
      val masks = ShadowMaskCache.forRoot(root)
      val mask = ShadowMask(pixels, silhouette, fittedRadii, sigma, blur, color)
      val canvas = node.beginRecording()
      mask.record(canvas, masks, density)
      node.endRecording()
      nodes.add(node)
      return
    }

    if (blur > 0) {
      val effect = RenderEffect.createBlurEffect(blur, blur, Shader.TileMode.DECAL)
      node.setRenderEffect(effect)
    }
    val shape = roundedPath(silhouette, expandedRadii)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.color = color
    val canvas = node.beginRecording()
    canvas.translate(-pixels.left.toFloat(), -pixels.top.toFloat())
    if (shadow.inset) {
      shape.fillType = Path.FillType.INVERSE_WINDING
      canvas.clipRect(effectBounds)
    }
    canvas.drawPath(shape, paint)
    node.endRecording()
    nodes.add(node)
  }

  fun opacityBounds(group: NitroViewGroup, state: ViewState): RectF {
    if (state.clipsContent || group.childCount == 0) return visualBounds
    alphaBounds.set(visualBounds)
    addChildBounds(group, alphaBounds, 0)
    return alphaBounds
  }

  private fun addChildBounds(group: ViewGroup, result: RectF, depth: Int) {
    if (depth == childBounds.size) childBounds.add(RectF())
    val bounds = childBounds[depth]
    for (index in 0 until group.childCount) {
      val child = group.getChildAt(index)
      if (child.visibility != View.VISIBLE) continue
      bounds.set(0f, 0f, child.width.toFloat(), child.height.toFloat())
      when (child) {
        is NitroViewGroup -> child.includeBoxShadowBounds(bounds)
        is VisibleImageView -> child.includeDropShadowBounds(bounds)
      }
      if (child is ViewGroup && !child.clipChildren) {
        val state = child.tag as? ViewState
        if (state?.clipsContent != true) addChildBounds(child, bounds, depth + 1)
      }
      val transform = child.matrix
      if (!transform.isIdentity) transform.mapRect(bounds)
      val left = child.left - group.scrollX
      val top = child.top - group.scrollY
      bounds.offset(left.toFloat(), top.toFloat())
      result.union(bounds)
    }
  }

  fun drawOutsets(canvas: Canvas) {
    if (outsets.isEmpty()) return
    val save = canvas.save()
    if (useRenderEffectForOutsets == false) canvas.clipRect(outsetClipBounds)
    canvas.clipOutPath(borderPath)
    for (node in outsets) canvas.drawRenderNode(node)
    canvas.restoreToCount(save)
  }

  fun drawInsets(canvas: Canvas) {
    if (insets.isEmpty()) return
    val save = canvas.save()
    canvas.clipPath(paddingPath)
    for (node in insets) canvas.drawRenderNode(node)
    canvas.restoreToCount(save)
  }
}
