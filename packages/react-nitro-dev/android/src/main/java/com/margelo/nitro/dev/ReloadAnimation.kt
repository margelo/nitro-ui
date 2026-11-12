package com.margelo.nitro.dev

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.app.Activity
import android.app.Dialog
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.view.Choreographer
import android.view.RoundedCorner
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.view.animation.AccelerateDecelerateInterpolator
import android.view.animation.DecelerateInterpolator
import androidx.core.view.WindowCompat
import androidx.core.view.doOnPreDraw
import androidx.core.view.drawToBitmap
import androidx.lifecycle.Lifecycle
import com.margelo.nitro.renderer.AndroidHost
import java.util.concurrent.CountDownLatch
import kotlin.math.min
import kotlin.math.pow

internal enum class ReloadMode { RELOAD, REFRESH }

private const val SCALE = 0.84f

/** Shrinks the app while it reloads, or pulses a glow around the screen while it refreshes. */
internal object ReloadAnimation {
  var isReloading = false
    private set(value) {
      field = value
      // The error sheet waits for the reload to end.
      if (value == false) ErrorSheet.present()
    }
  private var mode: ReloadMode? = null
  private var generation = 0
  private var animator: Animator? = null
  private var pulse: ValueAnimator? = null
  private var hideRequested = false
  private var finishing = false
  private var container: View? = null
  private var decor: View? = null
  private var decorBackground: Drawable? = null
  private var snapshot: Drawable? = null
  private var surface: ReloadSurface? = null
  private var label: LabelDrawable? = null
  private var glow: GlowDrawable? = null

  fun show(mode: ReloadMode) {
    hideRequested = false
    if (this.mode == mode && finishing == false) return
    remove()
    val activity = AndroidHost.activity
    val content = activity.findViewById<ViewGroup>(android.R.id.content)
    // NitroActivity keeps one container for the app's fragments across reloads.
    val container = content.getChildAt(0) as ViewGroup
    // There is no app to animate during the first launch.
    if (container.childCount == 0 || activity.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED) == false) {
      isReloading = false
      return
    }

    isReloading = mode == ReloadMode.RELOAD
    this.mode = mode
    generation += 1
    val shown = generation
    val decor = activity.window.decorView
    this.decor = decor
    this.container = container
    val style = DevStyle(activity)
    val radius = displayCornerRadius(decor)
    if (mode == ReloadMode.RELOAD) {
      // The old app's views go away during the reload, so its last frame stays on screen until the new app draws.
      val bitmap = container.drawToBitmap()
      val snapshot = BitmapDrawable(activity.resources, bitmap)
      snapshot.setBounds(0, 0, container.width, container.height)
      container.overlay.add(snapshot)
      this.snapshot = snapshot
      decorBackground = decor.background
      decor.background = ColorDrawable(Color.BLACK)
      val location = IntArray(2)
      container.getLocationInWindow(location)
      val surfaceLabel = LabelDrawable(style)
      surfaceLabel.setBounds(0, 0, decor.width, decor.height)
      surface = ReloadSurface(activity, bitmap, location[0].toFloat(), location[1].toFloat(), radius, surfaceLabel)
      // The live app takes over from the surface for the exit, with this copy of the label.
      val label = LabelDrawable(style)
      label.setBounds(0, 0, decor.width, decor.height)
      label.alpha = 0
      decor.overlay.add(label)
      this.label = label
      return
    }

    val glow = GlowDrawable(style, radius)
    glow.setBounds(0, 0, decor.width, decor.height)
    glow.alpha = 0
    decor.overlay.add(glow)
    this.glow = glow
    val entrance = ValueAnimator.ofInt(0, 255)
    entrance.duration = 400
    entrance.interpolator = AccelerateDecelerateInterpolator()
    entrance.addUpdateListener { glow.alpha = it.animatedValue as Int }
    entrance.addListener(object : AnimatorListenerAdapter() {
      override fun onAnimationEnd(animation: Animator) {
        if (generation != shown || animator !== animation) return
        animator = null
        if (hideRequested) finish() else startPulse()
      }
    })
    animator = entrance
    entrance.start()
  }

  fun hide() {
    hideRequested = true
    if (animator == null) finish()
  }

  private fun startPulse() {
    val glow = checkNotNull(glow)
    val pulse = ValueAnimator.ofInt(255, 0)
    pulse.duration = 400
    pulse.interpolator = AccelerateDecelerateInterpolator()
    pulse.repeatMode = ValueAnimator.REVERSE
    pulse.repeatCount = ValueAnimator.INFINITE
    pulse.addUpdateListener { glow.alpha = it.animatedValue as Int }
    this.pulse = pulse
    pulse.start()
  }

  private fun finish() {
    val mode = mode ?: return
    if (finishing) return
    finishing = true
    val shown = generation
    if (mode == ReloadMode.RELOAD) {
      val container = checkNotNull(container)
      // Wait for the new app's first frame, then swap the surface for the live app at the surface's scale.
      container.doOnPreDraw {
        if (generation != shown) return@doOnPreDraw
        val surface = checkNotNull(surface)
        snapshot?.let(container.overlay::remove)
        snapshot = null
        val radius = surface.radius
        container.outlineProvider = object : ViewOutlineProvider() {
          override fun getOutline(view: View, outline: Outline) {
            outline.setRoundRect(0, 0, view.width, view.height, radius)
          }
        }
        container.clipToOutline = true
        val progress = surface.progress
        setReloadProgress(progress)
        // Close the surface once this frame, which shows the live app, is on screen.
        container.postOnAnimation {
          if (this.surface === surface) {
            surface.close()
            this.surface = null
          }
        }
        exit(shown, progress) { setReloadProgress(it) }
      }
      container.invalidate()
    } else {
      pulse?.cancel()
      pulse = null
      val glow = checkNotNull(glow)
      val start = glow.alpha / 255f
      exit(shown, 1f) { glow.alpha = (255 * start * it).toInt() }
    }
  }

  private fun exit(shown: Int, from: Float, update: (Float) -> Unit) {
    val exit = ValueAnimator.ofFloat(from, 0f)
    exit.duration = 300
    exit.interpolator = AccelerateDecelerateInterpolator()
    exit.addUpdateListener { update(it.animatedValue as Float) }
    exit.addListener(object : AnimatorListenerAdapter() {
      override fun onAnimationEnd(animation: Animator) {
        if (generation != shown || animator !== animation) return
        animator = null
        cancel()
      }
    })
    animator = exit
    exit.start()
  }

  private fun setReloadProgress(progress: Float) {
    val container = checkNotNull(container)
    val scale = 1 - (1 - SCALE) * progress
    container.scaleX = scale
    container.scaleY = scale
    label?.alpha = (255 * progress).toInt()
  }

  fun cancel() {
    remove()
    isReloading = false
  }

  private fun remove() {
    generation += 1
    animator?.cancel()
    animator = null
    pulse?.cancel()
    pulse = null
    surface?.close()
    surface = null
    val container = container
    if (container != null) {
      container.scaleX = 1f
      container.scaleY = 1f
      container.clipToOutline = false
      container.outlineProvider = ViewOutlineProvider.BACKGROUND
      snapshot?.let(container.overlay::remove)
    }
    val decor = decor
    if (decor != null) {
      label?.let(decor.overlay::remove)
      glow?.let(decor.overlay::remove)
      if (mode == ReloadMode.RELOAD) decor.background = decorBackground
    }
    this.container = null
    this.decor = null
    decorBackground = null
    snapshot = null
    label = null
    glow = null
    mode = null
    hideRequested = false
    finishing = false
  }

  /** Android reports the screen's corner radius from Android 12. */
  private fun displayCornerRadius(view: View): Float {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return 0f
    val corner = view.rootWindowInsets.getRoundedCorner(RoundedCorner.POSITION_TOP_LEFT) ?: return 0f
    return corner.radius.toFloat()
  }
}

/** Draws the reload entrance on its own thread, so it keeps animating while the new bundle runs on the main thread. */
private class ReloadSurface(
  activity: Activity,
  private val snapshot: Bitmap,
  private val left: Float,
  private val top: Float,
  val radius: Float,
  private val label: LabelDrawable,
) : SurfaceHolder.Callback, Choreographer.FrameCallback {
  private val thread = HandlerThread("ReloadAnimation")
  private val handler: Handler
  private val dialog: Dialog
  private val interpolator = DecelerateInterpolator(1.5f)
  private val clip = Path()
  private val bounds = RectF()
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
  // Only the render thread uses these.
  private var holder: SurfaceHolder? = null
  private var start = -1L

  /** How far the app has shrunk, from 0 to 1. The render thread writes it and the main thread reads it. */
  @Volatile var progress = 0f
    private set

  init {
    thread.start()
    handler = Handler(thread.looper)
    val view = SurfaceView(activity)
    view.setZOrderOnTop(true)
    view.holder.addCallback(this)
    dialog = Dialog(activity, android.R.style.Theme_Translucent_NoTitleBar)
    dialog.setContentView(view)
    dialog.setCancelable(false)
    val window = checkNotNull(dialog.window)
    window.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
    WindowCompat.setDecorFitsSystemWindows(window, false)
    window.setWindowAnimations(0)
    dialog.show()
  }

  override fun surfaceCreated(holder: SurfaceHolder) {
    handler.post {
      this.holder = holder
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {}

  override fun surfaceDestroyed(holder: SurfaceHolder) {
    // The render thread must stop drawing before the surface goes away.
    val stopped = CountDownLatch(1)
    val posted = handler.post {
      this.holder = null
      Choreographer.getInstance().removeFrameCallback(this)
      stopped.countDown()
    }
    if (posted) stopped.await()
  }

  override fun doFrame(frameTimeNanos: Long) {
    val holder = holder ?: return
    if (start < 0) start = frameTimeNanos
    val linear = min(1f, (frameTimeNanos - start) / 350_000_000f)
    val progress = interpolator.getInterpolation(linear)
    this.progress = progress
    val canvas = holder.lockHardwareCanvas()
    try {
      draw(canvas, progress)
    } finally {
      holder.unlockCanvasAndPost(canvas)
    }
    // The last frame stays on screen until the live app takes over.
    if (linear < 1f) Choreographer.getInstance().postFrameCallback(this)
  }

  private fun draw(canvas: Canvas, progress: Float) {
    canvas.drawColor(Color.BLACK)
    val scale = 1 - (1 - SCALE) * progress
    bounds.set(left, top, left + snapshot.width, top + snapshot.height)
    canvas.save()
    canvas.scale(scale, scale, bounds.centerX(), bounds.centerY())
    clip.reset()
    clip.addRoundRect(bounds, radius, radius, Path.Direction.CW)
    canvas.clipPath(clip)
    canvas.drawBitmap(snapshot, left, top, paint)
    canvas.restore()
    label.alpha = (255 * progress).toInt()
    label.draw(canvas)
  }

  fun close() {
    dialog.dismiss()
    thread.quitSafely()
  }
}

/** "Loading JS bundle", halfway between the scaled app's bottom edge and the screen's bottom edge. */
private class LabelDrawable(style: DevStyle) : Drawable() {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)

  init {
    paint.color = Color.WHITE
    paint.textSize = style.sp(14f)
    paint.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    paint.textAlign = Paint.Align.CENTER
  }

  override fun draw(canvas: Canvas) {
    val centerY = bounds.top + bounds.height() * (3 + SCALE) / 4
    val baseline = centerY - (paint.ascent() + paint.descent()) / 2
    canvas.drawText("Loading JS bundle", bounds.exactCenterX(), baseline, paint)
  }

  override fun setAlpha(alpha: Int) {
    paint.alpha = alpha
    invalidateSelf()
  }

  override fun getAlpha() = paint.alpha

  override fun setColorFilter(colorFilter: ColorFilter?) {}

  @Deprecated("Deprecated in Java")
  override fun getOpacity() = PixelFormat.TRANSLUCENT
}

/** 80 rings, 1 dp apart, that fade inwards from the screen's edge. */
private class GlowDrawable(private val style: DevStyle, private val radius: Float) : Drawable() {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val rect = RectF()
  private var opacity = 255

  init {
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = style.dp(1f)
  }

  override fun draw(canvas: Canvas) {
    val purple = Color.rgb(0x82, 0x32, 0xFF)
    for (inset in 0 until RINGS) {
      val distance = style.dp(inset.toFloat())
      val ring = 0.65f * (1 - inset.toFloat() / RINGS).pow(2)
      paint.color = DevStyle.withAlpha(purple, ring * opacity / 255f)
      // The stroke is centered on the rectangle, so inset it by half its width to stay inside the ring.
      val edge = distance + paint.strokeWidth / 2
      rect.set(bounds.left + edge, bounds.top + edge, bounds.right - edge, bounds.bottom - edge)
      val corner = maxOf(0f, radius - distance)
      canvas.drawRoundRect(rect, corner, corner, paint)
    }
  }

  override fun setAlpha(alpha: Int) {
    opacity = alpha
    invalidateSelf()
  }

  override fun getAlpha() = opacity

  override fun setColorFilter(colorFilter: ColorFilter?) {}

  @Deprecated("Deprecated in Java")
  override fun getOpacity() = PixelFormat.TRANSLUCENT

  companion object {
    const val RINGS = 80
  }
}
