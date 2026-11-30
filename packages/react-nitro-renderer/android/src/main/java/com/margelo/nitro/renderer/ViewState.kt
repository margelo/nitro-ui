package com.margelo.nitro.renderer

import android.graphics.RectF
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.annotation.Keep
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.margelo.nitro.core.Callback
import kotlin.math.roundToInt

class ViewState(
  val view: View,
  measure: LayoutNode.Measure? = null,
) :
  ViewOperations, ActivityAttachment {
  private lateinit var owner: HybridViewSpec
  var parentReference: HybridViewSpec? = null
  var density = view.resources.displayMetrics.density
    private set
  val layoutNode = LayoutNode(density, measure, this)

  internal var cornerPixels = squareCorners
    private set
  internal var borderPixels = 0
    private set
  internal val clipsContent: Boolean get() = clipsToBounds
  private val background = GradientDrawable()
  private var gradientBackground: GradientBackground? = null
  private val textInsets = if (view is TextView) FloatArray(4) else null
  var layoutFrame = Frame(0.0, 0.0, 0.0, 0.0)
  private var gestures: GestureDispatcher? = null

  fun bind(owner: HybridViewSpec) {
    AndroidHost.register(this)
    this.owner = owner
    view.tag = this
    view.background = background
  }

  override fun onActivityAttached(activity: androidx.fragment.app.FragmentActivity) {
    val nextDensity = view.resources.displayMetrics.density
    if (nextDensity == density) return
    val ratio = nextDensity / density
    density = nextDensity
    layoutNode.setScale(nextDensity)
    view.translationX *= ratio
    view.translationY *= ratio
    view.translationZ *= ratio
    updateBorder()
    updateCorners()
    setFrame(layoutFrame)
  }

  override fun onActivityDetached() {}

  override val parent
    get() = parentReference

  override val layoutNodePtr
    get() = layoutNode.pointer

  override val safeAreaInsets: EdgeInsets
    get() {
      val windowInsets =
        ViewCompat.getRootWindowInsets(view) ?: return EdgeInsets(0.0, 0.0, 0.0, 0.0)
      val bars = WindowInsetsCompat.Type.systemBars()
      val cutouts = WindowInsetsCompat.Type.displayCutout()
      val types = bars or cutouts
      val insets = windowInsets.getInsets(types)
      if (!view.isAttachedToWindow) return EdgeInsets(0.0, 0.0, 0.0, 0.0)
      // Where the view is drawn, with its own and every parent's transform applied to its whole frame.
      val frame = RectF(0f, 0f, view.width.toFloat(), view.height.toFloat())
      var root = view
      while (true) {
        if (!root.matrix.isIdentity) root.matrix.mapRect(frame)
        frame.offset(root.left.toFloat(), root.top.toFloat())
        val parent = root.parent as? View ?: break
        frame.offset(-parent.scrollX.toFloat(), -parent.scrollY.toFloat())
        root = parent
      }
      val top = maxOf(0f, insets.top - maxOf(frame.top, 0f))
      val left = maxOf(0f, insets.left - maxOf(frame.left, 0f))
      val bottom = maxOf(0f, minOf(frame.bottom - root.height, 0f) + insets.bottom)
      val right = maxOf(0f, minOf(frame.right - root.width, 0f) + insets.right)
      val scale = density.toDouble()
      return EdgeInsets(top / scale, right / scale, bottom / scale, left / scale)
    }

  private var backgroundColorValue: Double? = null
  override val backgroundColor
    get() = backgroundColorValue

  override fun setBackgroundColor(color: Double?) {
    val argb = color?.let(::colorToArgb)
    HybridAnimator.record(this)
    backgroundColorValue = color
    updateSolidColor(argb)
    if (gradientBackground != null) {
      gradientBackground = null
      updateBorder()
      view.background = background
    }
  }

  fun setBackgroundGradient(gradient: LinearGradientOptions) {
    val current = gradientBackground
    if (current != null) {
      current.update(gradient)
      return
    }
    val next = GradientBackground()
    next.update(gradient)
    val layers = arrayOf(next, next.border)
    val drawable = LayerDrawable(layers)
    gradientBackground = next
    backgroundColorValue = null
    updateBorder()
    updateCorners()
    view.background = drawable
  }

  override var opacity: Double
    get() = view.alpha.toDouble()
    set(value) {
      HybridAnimator.record(this)
      view.alpha = value.toFloat()
    }

  override fun setHidden(hidden: Boolean) {
    view.visibility = if (hidden) View.GONE else View.VISIBLE
  }

  override var borderWidth: Double? = null
    set(value) {
      HybridAnimator.record(this)
      field = value
      updateBorder()
    }

  private var borderColorValue: Double? = null
  override val borderColor
    get() = borderColorValue

  override fun setBorderColor(color: Double?) {
    HybridAnimator.record(this)
    if (color != null) colorToArgb(color)
    borderColorValue = color
    updateBorder()
  }

  private fun updateBorder() {
    val width = borderWidth ?: 0.0
    val color = borderColor?.let(::colorToArgb) ?: 0
    applyAnimatedBorder(color, width)
  }

  override var cornerRadius = 0.0
    set(value) {
      HybridAnimator.record(this)
      field = value
      updateCorners()
    }

  override var maskedCorners = Corner.entries.toTypedArray()
    set(value) {
      HybridAnimator.record(this)
      field = value
      updateCorners()
    }

  // Android exposes circular corners. Continuous is a best-effort shape preference.
  override var cornerCurve = CornerCurve.CIRCULAR

  private fun updateCorners(radius: Double = cornerRadius) {
    val radii = FloatArray(8)
    val corners = arrayOf(Corner.TOPLEFT, Corner.TOPRIGHT, Corner.BOTTOMRIGHT, Corner.BOTTOMLEFT)
    val pixelRadius = (radius * density).toFloat()
    for ((index, corner) in corners.withIndex()) {
      val cornerRadius = if (corner in maskedCorners) pixelRadius else 0f
      radii[index * 2] = cornerRadius
      radii[index * 2 + 1] = cornerRadius
    }
    cornerPixels = radii
    val firstRadius = radii[0]
    if (radii.all { it == firstRadius }) {
      // Android versions before 13 require a round-rect outline to clip rounded corners.
      background.cornerRadius = firstRadius
    } else {
      background.cornerRadii = radii
    }
    gradientBackground?.setCorners(radii)
    view.invalidateOutline()
  }

  override val translation: Point3D
    get() {
      val scale = density.toDouble()
      return Point3D(
        view.translationX / scale,
        view.translationY / scale,
        view.translationZ / scale,
      )
    }

  override fun setTranslation(x: Double, y: Double, z: Double) {
    HybridAnimator.record(this)
    val validX = x.isFinite()
    val validY = y.isFinite()
    val validZ = z.isFinite()
    require(validX && validY && validZ) { "Translation must contain finite numbers." }
    view.translationX = (x * density).toFloat()
    view.translationY = (y * density).toFloat()
    view.translationZ = (z * density).toFloat()
  }

  override val scale: Point3D
    get() {
      val x = view.scaleX.toDouble()
      val y = view.scaleY.toDouble()
      return Point3D(x, y, 1.0)
    }

  override fun setScale(x: Double, y: Double, z: Double) {
    HybridAnimator.record(this)
    val validX = x.isFinite()
    val validY = y.isFinite()
    val validZ = z.isFinite()
    require(validX && validY && validZ) { "Scale must contain finite numbers." }
    require(z == 1.0 || z == x && x == y) {
      "Android views support X/Y scale; independent Z scale is unavailable."
    }
    view.scaleX = x.toFloat()
    view.scaleY = y.toFloat()
  }

  override val rotation: Double
    get() = view.rotation.toDouble()

  override fun setRotation(degrees: Double) {
    HybridAnimator.record(this)
    require(degrees.isFinite()) { "Rotation must be a finite number." }
    view.rotation = degrees.toFloat()
  }

  override fun getFrame(): Frame {
    val scale = density.toDouble()
    return Frame(view.left / scale, view.top / scale, view.width / scale, view.height / scale)
  }

  @Keep
  fun applyLayoutFrame(x: Double, y: Double, width: Double, height: Double) {
    val frame = Frame(x, y, width, height)
    owner.setFrame(frame)
  }

  override fun setFrame(frame: Frame) {
    HybridAnimator.record(this)
    this.layoutFrame = frame
    val left = (frame.x * density).roundToInt()
    val top = (frame.y * density).roundToInt()
    val pixelWidth = (frame.width * density).roundToInt()
    val pixelHeight = (frame.height * density).roundToInt()
    val width = pixelWidth.coerceAtLeast(0)
    val height = pixelHeight.coerceAtLeast(0)
    val widthSpec = View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY)
    val heightSpec = View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY)
    val group = view as? NitroViewGroup
    group?.measuresChildren = false
    try {
      view.measure(widthSpec, heightSpec)
    } finally {
      group?.measuresChildren = true
    }
    view.layout(left, top, left + width, top + height)
    if (textInsets != null) {
      layoutNode.readInsets(textInsets)
      val insetLeft = (textInsets[3] * density).roundToInt()
      val insetTop = (textInsets[0] * density).roundToInt()
      val insetRight = (textInsets[1] * density).roundToInt()
      val insetBottom = (textInsets[2] * density).roundToInt()
      view.setPadding(insetLeft, insetTop, insetRight, insetBottom)
    }
    view.requestLayout()
  }

  override fun appendChild(child: HybridViewSpec) {
    val group = view as? ViewGroup ?: error("This view does not support children.")
    val state = of(child)
    val previous = state.view.parent as? ViewGroup
    previous?.removeView(state.view)
    group.addView(state.view)
    state.parentReference = owner
  }

  override fun insertBefore(child: HybridViewSpec, beforeChild: HybridViewSpec) {
    if (child === beforeChild) return
    val group = view as? ViewGroup ?: error("This view does not support children.")
    val state = of(child)
    val before = of(beforeChild)
    require(before.view.parent === group) { "beforeChild is not a child of this view." }
    val previous = state.view.parent as? ViewGroup
    previous?.removeView(state.view)
    val index = group.indexOfChild(before.view)
    group.addView(state.view, index)
    state.parentReference = owner
  }

  override fun removeChild(child: HybridViewSpec) {
    val state = of(child)
    require(state.parentReference === owner) { "Cannot remove a view from another parent." }
    val group = view as? ViewGroup ?: error("This view does not support children.")
    group.removeView(state.view)
    state.parentReference = null
  }

  override var clipsToBounds = false
    set(value) {
      if (field == value) return
      field = value
      updateClipping()
      view.invalidate()
    }

  override fun afterUpdate() = updateClipping()

  internal fun updateClipping() {
    val paintsOutside = when (view) {
      is NitroViewGroup -> view.hasBoxShadows
      is VisibleImageView -> view.hasDropShadows
      else -> false
    }
    view.clipToOutline = clipsToBounds && cornerRadius > 0 && !paintsOutside
    // NitroViewGroup clips at its own edge while allowing each child to paint its shadow.
    if (view is ViewGroup && view !is NitroViewGroup) view.clipChildren = clipsToBounds
  }

  override var isUserInteractionEnabled = true
    set(value) {
      field = value
      view.isEnabled = value
    }

  override fun setGestureRecognizers(gestureRecognizers: Array<HybridGestureRecognizerSpec>?) {
    gestures?.detach()
    gestures = gestureRecognizers?.let { GestureDispatcher(view, it) }
  }

  override fun animate(duration: Double, curve: AnimationCurve, animations: Callback<() -> Unit>) =
    HybridAnimator.capture(duration, curve, null, animations)

  override fun animateSpring(
    duration: Double,
    dampingRatio: Double,
    animations: Callback<() -> Unit>,
  ) = HybridAnimator.capture(duration, AnimationCurve.LINEAR, dampingRatio, animations)

  internal fun applyAnimatedBackground(color: Int?) {
    if (gradientBackground == null) updateSolidColor(color)
  }

  private fun updateSolidColor(color: Int?) {
    if (color == null) background.setColor(null)
    else background.setColor(color)
  }

  internal fun applyAnimatedBorder(color: Int, width: Double) {
    val pixels = (width * density).roundToInt()
    borderPixels = pixels.coerceAtLeast(0)
    val border = gradientBackground?.border ?: background
    border.setStroke(pixels, color)
  }

  internal fun applyAnimatedRadius(radius: Double) {
    updateCorners(radius)
  }

  companion object {
    private val squareCorners = FloatArray(8)

    fun of(view: HybridViewSpec): ViewState =
      when (view) {
        is NativeView -> view.nativeState
        else -> error("View does not expose an Android native view.")
      }

    fun colorToArgb(color: Double): Int {
      val finite = color.isFinite()
      require(finite && color >= 0 && color <= 0xffffffffL && color % 1 == 0.0) {
        "Expected a 0xRRGGBBAA color between 0 and 0xffffffff."
      }
      val rgba = color.toLong()
      return ((rgba ushr 8) or ((rgba and 255) shl 24)).toInt()
    }

    fun argbToColor(argb: Int): Double {
      val value = argb.toLong() and 0xffffffffL
      return (((value and 0xffffff) shl 8) or (value ushr 24)).toDouble()
    }
  }
}

interface NativeView {
  val nativeState: ViewState
}
