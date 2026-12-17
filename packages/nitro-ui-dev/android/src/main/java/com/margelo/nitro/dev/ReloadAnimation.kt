package com.margelo.nitro.dev

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.app.Activity
import android.app.Dialog
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Picture
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLContext
import android.opengl.EGLSurface
import android.opengl.GLES20
import android.opengl.GLUtils
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.view.Choreographer
import android.view.RoundedCorner
import android.view.Surface
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.View
import android.view.WindowManager
import android.view.animation.AccelerateDecelerateInterpolator
import android.view.animation.DecelerateInterpolator
import androidx.core.view.WindowCompat
import androidx.core.view.doOnPreDraw
import androidx.core.view.drawToBitmap
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import com.margelo.nitro.renderer.AndroidHost
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.CountDownLatch
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.min
import kotlin.math.pow

internal enum class ReloadMode { RELOAD, REFRESH }

/** Draws the view into heap pixels. Image views can show hardware bitmaps, which a bitmap's canvas refuses to draw. */
private fun capture(view: View): Bitmap {
  if (Build.VERSION.SDK_INT < 28) return view.drawToBitmap()
  check(view.isLaidOut) { "The view needs a size before it can be captured." }
  val picture = Picture()
  val canvas = picture.beginRecording(view.width, view.height)
  canvas.translate(-view.scrollX.toFloat(), -view.scrollY.toFloat())
  view.draw(canvas)
  picture.endRecording()
  // A recording with hardware bitmaps is drawn by the GPU and read back.
  return Bitmap.createBitmap(picture, view.width, view.height, Bitmap.Config.ARGB_8888)
}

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
  private var snapshot: Drawable? = null
  private var surface: ReloadSurface? = null
  // Creating the overlay's window and OpenGL context delays a reload, so they stay alive, hidden, between reloads.
  private var overlay: ReloadSurface? = null
  private var glow: GlowDrawable? = null
  private var lifecycle: Lifecycle? = null
  // The dialog belongs to the Activity, so it has to close before the Activity is destroyed, for example by a rotation.
  private val cancelOnDestroy = LifecycleEventObserver { _, event -> if (event == Lifecycle.Event.ON_DESTROY) cancel() }

  fun show(mode: ReloadMode) {
    hideRequested = false
    if (this.mode == mode && finishing == false) return
    remove()
    val activity = AndroidHost.activity
    val container = AndroidHost.rootContainer
    // There is no app to animate during the first launch.
    if (container.childCount == 0 || activity.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED) == false) {
      isReloading = false
      return
    }

    isReloading = mode == ReloadMode.RELOAD
    this.mode = mode
    activity.lifecycle.addObserver(cancelOnDestroy)
    lifecycle = activity.lifecycle
    generation += 1
    val shown = generation
    val decor = activity.window.decorView
    this.decor = decor
    this.container = container
    val style = DevStyle(activity)
    val radius = displayCornerRadius(decor)
    if (mode == ReloadMode.RELOAD) {
      // The old app's views go away during the reload, so its last frame stays on screen until the new app draws.
      val bitmap = capture(container)
      val snapshot = BitmapDrawable(activity.resources, bitmap)
      snapshot.setBounds(0, 0, container.width, container.height)
      container.overlay.add(snapshot)
      this.snapshot = snapshot
      val location = IntArray(2)
      container.getLocationInWindow(location)
      val label = LabelDrawable(style)
      label.setBounds(0, 0, decor.width, decor.height)
      val surface = overlay(activity)
      surface.show(bitmap, location[0].toFloat(), location[1].toFloat(), radius, label)
      this.surface = surface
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
    // A hot update blocks the main thread, which animates the glow, so a finished update fades nothing in or out.
    if (mode == ReloadMode.REFRESH && finishing == false && glow?.alpha == 0) {
      cancel()
      return
    }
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
      // Wait for the new app's first frame, then grow a snapshot of it back to full size.
      container.doOnPreDraw {
        if (generation != shown) return@doOnPreDraw
        snapshot?.let(container.overlay::remove)
        snapshot = null
        checkNotNull(surface).exit(capture(container)) {
          if (generation == shown) cancel()
        }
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

  fun cancel() {
    remove()
    isReloading = false
  }

  private fun remove() {
    lifecycle?.removeObserver(cancelOnDestroy)
    lifecycle = null
    generation += 1
    animator?.cancel()
    animator = null
    pulse?.cancel()
    pulse = null
    surface?.hide()
    surface = null
    val container = container
    if (container != null) {
      snapshot?.let(container.overlay::remove)
    }
    val decor = decor
    if (decor != null) {
      glow?.let(decor.overlay::remove)
    }
    this.container = null
    this.decor = null
    snapshot = null
    glow = null
    mode = null
    hideRequested = false
    finishing = false
  }

  /** The Activity's overlay, which closes with the Activity. */
  private fun overlay(activity: FragmentActivity): ReloadSurface {
    val current = overlay
    if (current != null && current.activity === activity) return current
    current?.dispose()
    val created = ReloadSurface(activity)
    overlay = created
    activity.lifecycle.addObserver(object : DefaultLifecycleObserver {
      override fun onDestroy(owner: LifecycleOwner) {
        if (overlay === created) overlay = null
        created.dispose()
      }
    })
    return created
  }

  /** Android reports the screen's corner radius from Android 12. */
  private fun displayCornerRadius(view: View): Float {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return 0f
    val corner = view.rootWindowInsets.getRoundedCorner(RoundedCorner.POSITION_TOP_LEFT) ?: return 0f
    return corner.radius.toFloat()
  }
}

/**
 * Draws the reload entrance on its own thread, so it keeps animating while the new bundle runs on the main thread.
 * Its window, thread and OpenGL context are reused by later reloads, so call [dispose] when its Activity ends.
 */
private class ReloadSurface(val activity: Activity) : SurfaceHolder.Callback, Choreographer.FrameCallback {
  private val thread = HandlerThread("ReloadAnimation")
  private val handler: Handler
  private val main = Handler(Looper.getMainLooper())
  private val dialog: Dialog
  private val interpolator = DecelerateInterpolator(1.5f)
  private val exitInterpolator = AccelerateDecelerateInterpolator()
  // Only the render thread uses these.
  private var renderer: ReloadRenderer? = null
  private var content: Content? = null
  private var start = -1L
  /** How far the app has shrunk, from 0 to 1. */
  private var progress = 0f
  private var exit: Exit? = null

  private class Content(val snapshot: Bitmap, val left: Float, val top: Float, val radius: Float, val label: LabelDrawable)

  private class Exit(val snapshot: Bitmap, val onEnd: () -> Unit) {
    var from = 0f
    var start = -1L
  }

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
    // The legacy translucent theme leaves the system bars opaque without this.
    window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
    window.statusBarColor = Color.TRANSPARENT
    window.navigationBarColor = Color.TRANSPARENT
    window.setWindowAnimations(0)
  }

  /** Shrinks this snapshot of the old app until [exit]. */
  fun show(snapshot: Bitmap, left: Float, top: Float, radius: Float, label: LabelDrawable) {
    val content = Content(snapshot, left, top, radius, label)
    handler.post {
      this.content = content
      exit = null
      start = -1L
      progress = 0f
      // The surface survives a hide that is followed by a show before the next frame.
      if (renderer?.isAttached == true) startEntrance()
    }
    dialog.show()
  }

  override fun surfaceCreated(holder: SurfaceHolder) {
    handler.post {
      val renderer = renderer ?: ReloadRenderer().also { renderer = it }
      renderer.attach(holder.surface)
      // The new app can be ready before the dialog's surface exists.
      if (exit != null) startExit() else if (content != null) startEntrance()
    }
  }

  private fun startEntrance() {
    val content = checkNotNull(content)
    checkNotNull(renderer).setContent(content.snapshot, content.left, content.top, content.radius, content.label)
    Choreographer.getInstance().removeFrameCallback(this)
    Choreographer.getInstance().postFrameCallback(this)
  }

  /** Replaces the old app's snapshot with the new app's and grows it back to full size, then calls onEnd on the main thread. */
  fun exit(snapshot: Bitmap, onEnd: () -> Unit) {
    handler.post {
      exit = Exit(snapshot, onEnd)
      if (renderer?.isAttached == true && content != null) startExit()
    }
  }

  private fun startExit() {
    val exit = checkNotNull(exit)
    val renderer = checkNotNull(renderer)
    // A surface created during the exit has no textures yet.
    if (renderer.hasContent == false) {
      val content = checkNotNull(content)
      renderer.setContent(content.snapshot, content.left, content.top, content.radius, content.label)
    }
    exit.from = progress
    renderer.replaceSnapshot(exit.snapshot)
    Choreographer.getInstance().removeFrameCallback(this)
    Choreographer.getInstance().postFrameCallback(this)
  }

  override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {}

  override fun surfaceDestroyed(holder: SurfaceHolder) {
    // The render thread draws every frame itself, so once it releases the surface nothing draws into it.
    val stopped = CountDownLatch(1)
    val posted = handler.post {
      Choreographer.getInstance().removeFrameCallback(this)
      renderer?.detach()
      stopped.countDown()
    }
    if (posted) stopped.await()
  }

  override fun doFrame(frameTimeNanos: Long) {
    val renderer = renderer ?: return
    val exit = exit
    if (exit != null) {
      if (exit.start < 0) exit.start = frameTimeNanos
      val linear = min(1f, (frameTimeNanos - exit.start) / EXIT_NANOS)
      renderer.draw(exit.from * (1 - exitInterpolator.getInterpolation(linear)))
      // The last frame shows the new app at full size, so hiding the surface reveals the same picture.
      if (linear < 1f) Choreographer.getInstance().postFrameCallback(this) else main.post(exit.onEnd)
      return
    }
    if (start < 0) start = frameTimeNanos
    val linear = min(1f, (frameTimeNanos - start) / 350_000_000f)
    val progress = interpolator.getInterpolation(linear)
    this.progress = progress
    renderer.draw(progress)
    // The last frame stays on screen until the live app takes over.
    if (linear < 1f) Choreographer.getInstance().postFrameCallback(this)
  }

  /** Hides the window until the next reload. */
  fun hide() {
    handler.post {
      Choreographer.getInstance().removeFrameCallback(this)
      content = null
      exit = null
    }
    dialog.hide()
  }

  fun dispose() {
    // Dismissing destroys the surface, which detaches the renderer first.
    dialog.dismiss()
    handler.post {
      renderer?.release()
      renderer = null
    }
    thread.quitSafely()
  }

  companion object {
    // Shorter than iOS, because Android has to capture and upload the new app's snapshot before it starts.
    const val EXIT_NANOS = 200_000_000f
  }
}

/** Draws the scaled snapshot and the label with OpenGL ES 2.0. Only the render thread uses it. */
private class ReloadRenderer {
  private val display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
  private val config: EGLConfig
  private val context: EGLContext
  private var eglSurface = EGL14.EGL_NO_SURFACE
  private var program = 0
  private var position = 0
  private var textureCoordinate = 0
  private var opacity = 0
  private var viewport = 0
  private var snapshotTexture = 0
  private var labelTexture = 0
  private var left = 0f
  private var top = 0f
  private var radius = 0f
  private var snapshotWidth = 0f
  private var snapshotHeight = 0f
  private var labelWidth = 0f
  private var labelTop = 0f
  private var labelBottom = 0f
  private val quad = ByteBuffer.allocateDirect(16 * Float.SIZE_BYTES).order(ByteOrder.nativeOrder()).asFloatBuffer()

  val isAttached get() = eglSurface != EGL14.EGL_NO_SURFACE
  val hasContent get() = snapshotTexture != 0

  init {
    val version = IntArray(2)
    check(EGL14.eglInitialize(display, version, 0, version, 1)) { "Could not initialize EGL." }
    val attributes = intArrayOf(
      EGL14.EGL_RED_SIZE, 8,
      EGL14.EGL_GREEN_SIZE, 8,
      EGL14.EGL_BLUE_SIZE, 8,
      EGL14.EGL_ALPHA_SIZE, 8,
      EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT,
      EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT,
      EGL14.EGL_NONE,
    )
    val configs = arrayOfNulls<EGLConfig>(1)
    val count = IntArray(1)
    val chosen = EGL14.eglChooseConfig(display, attributes, 0, configs, 0, 1, count, 0)
    check(chosen && count[0] == 1) { "Could not find an RGBA 8888 EGL config." }
    config = checkNotNull(configs[0])
    val contextAttributes = intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE)
    context = EGL14.eglCreateContext(display, config, EGL14.EGL_NO_CONTEXT, contextAttributes, 0)
    check(context != EGL14.EGL_NO_CONTEXT) { "Could not create an EGL context." }
  }

  /** Draws into this surface until [detach]. The program outlives the surface, so it compiles only once. */
  fun attach(surface: Surface) {
    eglSurface = EGL14.eglCreateWindowSurface(display, config, surface, intArrayOf(EGL14.EGL_NONE), 0)
    check(eglSurface != EGL14.EGL_NO_SURFACE) { "Could not create an EGL surface." }
    check(EGL14.eglMakeCurrent(display, eglSurface, eglSurface, context)) { "Could not make the EGL context current." }
    if (program == 0) {
      program = createProgram()
      position = GLES20.glGetAttribLocation(program, "position")
      textureCoordinate = GLES20.glGetAttribLocation(program, "textureCoordinate")
      opacity = GLES20.glGetUniformLocation(program, "opacity")
      viewport = GLES20.glGetUniformLocation(program, "viewport")
      GLES20.glUseProgram(program)
      GLES20.glEnableVertexAttribArray(position)
      GLES20.glEnableVertexAttribArray(textureCoordinate)
      // Bitmaps hold premultiplied colors.
      GLES20.glEnable(GLES20.GL_BLEND)
      GLES20.glBlendFunc(GLES20.GL_ONE, GLES20.GL_ONE_MINUS_SRC_ALPHA)
      GLES20.glClearColor(0f, 0f, 0f, 1f)
    }
    val width = IntArray(1)
    val height = IntArray(1)
    EGL14.eglQuerySurface(display, eglSurface, EGL14.EGL_WIDTH, width, 0)
    EGL14.eglQuerySurface(display, eglSurface, EGL14.EGL_HEIGHT, height, 0)
    GLES20.glViewport(0, 0, width[0], height[0])
    GLES20.glUniform2f(viewport, width[0].toFloat(), height[0].toFloat())
  }

  /** Draws this snapshot and label from now on. The snapshot stays valid, because the app's window shows it too. */
  fun setContent(snapshot: Bitmap, left: Float, top: Float, radius: Float, label: LabelDrawable) {
    deleteTextures()
    this.left = left
    this.top = top
    this.radius = radius
    snapshotWidth = snapshot.width.toFloat()
    snapshotHeight = snapshot.height.toFloat()
    snapshotTexture = createTexture(rounded(snapshot))
    labelWidth = label.bounds.width().toFloat()
    labelTop = floor(label.lineTop)
    labelBottom = ceil(label.lineBottom)
    val line = Bitmap.createBitmap(labelWidth.toInt(), (labelBottom - labelTop).toInt(), Bitmap.Config.ARGB_8888)
    val canvas = Canvas(line)
    canvas.translate(0f, -labelTop)
    label.draw(canvas)
    labelTexture = createTexture(line)
  }

  /** Draws this snapshot from now on. */
  fun replaceSnapshot(snapshot: Bitmap) {
    GLES20.glDeleteTextures(1, intArrayOf(snapshotTexture), 0)
    snapshotWidth = snapshot.width.toFloat()
    snapshotHeight = snapshot.height.toFloat()
    snapshotTexture = createTexture(rounded(snapshot))
  }

  fun draw(progress: Float) {
    GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT)
    val scale = 1 - (1 - SCALE) * progress
    val centerX = left + snapshotWidth / 2
    val centerY = top + snapshotHeight / 2
    val halfWidth = snapshotWidth * scale / 2
    val halfHeight = snapshotHeight * scale / 2
    drawQuad(snapshotTexture, centerX - halfWidth, centerY - halfHeight, centerX + halfWidth, centerY + halfHeight, 1f)
    drawQuad(labelTexture, 0f, labelTop, labelWidth, labelBottom, progress)
    check(EGL14.eglSwapBuffers(display, eglSurface)) { "Could not show the reload frame." }
  }

  /** Frees the surface and the textures. The context and program stay for the next surface. */
  fun detach() {
    if (isAttached == false) return
    deleteTextures()
    EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
    EGL14.eglDestroySurface(display, eglSurface)
    eglSurface = EGL14.EGL_NO_SURFACE
  }

  fun release() {
    detach()
    EGL14.eglDestroyContext(display, context)
    EGL14.eglReleaseThread()
    EGL14.eglTerminate(display)
  }

  private fun deleteTextures() {
    val textures = intArrayOf(snapshotTexture, labelTexture).filter { it != 0 }.toIntArray()
    if (textures.isNotEmpty()) GLES20.glDeleteTextures(textures.size, textures, 0)
    snapshotTexture = 0
    labelTexture = 0
  }

  private fun drawQuad(texture: Int, left: Float, top: Float, right: Float, bottom: Float, alpha: Float) {
    quad.clear()
    quad.put(left).put(top).put(0f).put(0f)
    quad.put(right).put(top).put(1f).put(0f)
    quad.put(left).put(bottom).put(0f).put(1f)
    quad.put(right).put(bottom).put(1f).put(1f)
    val stride = 4 * Float.SIZE_BYTES
    quad.position(0)
    GLES20.glVertexAttribPointer(position, 2, GLES20.GL_FLOAT, false, stride, quad)
    quad.position(2)
    GLES20.glVertexAttribPointer(textureCoordinate, 2, GLES20.GL_FLOAT, false, stride, quad)
    GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, texture)
    GLES20.glUniform1f(opacity, alpha)
    GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
  }

  /** Uploads the bitmap and frees it. */
  private fun createTexture(bitmap: Bitmap): Int {
    val textures = IntArray(1)
    GLES20.glGenTextures(1, textures, 0)
    GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textures[0])
    GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
    GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
    GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
    GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
    GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, bitmap, 0)
    bitmap.recycle()
    return textures[0]
  }

  /** The snapshot with the screen's rounded corners, which shrink with it. */
  private fun rounded(snapshot: Bitmap): Bitmap {
    val rounded = Bitmap.createBitmap(snapshot.width, snapshot.height, Bitmap.Config.ARGB_8888)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.shader = BitmapShader(snapshot, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
    Canvas(rounded).drawRoundRect(0f, 0f, snapshotWidth, snapshotHeight, radius, radius, paint)
    return rounded
  }

  private fun createProgram(): Int {
    val program = GLES20.glCreateProgram()
    GLES20.glAttachShader(program, compile(GLES20.GL_VERTEX_SHADER, VERTEX_SHADER))
    GLES20.glAttachShader(program, compile(GLES20.GL_FRAGMENT_SHADER, FRAGMENT_SHADER))
    GLES20.glLinkProgram(program)
    val status = IntArray(1)
    GLES20.glGetProgramiv(program, GLES20.GL_LINK_STATUS, status, 0)
    check(status[0] == GLES20.GL_TRUE) { GLES20.glGetProgramInfoLog(program) }
    return program
  }

  private fun compile(type: Int, source: String): Int {
    val shader = GLES20.glCreateShader(type)
    GLES20.glShaderSource(shader, source)
    GLES20.glCompileShader(shader)
    val status = IntArray(1)
    GLES20.glGetShaderiv(shader, GLES20.GL_COMPILE_STATUS, status, 0)
    check(status[0] == GLES20.GL_TRUE) { GLES20.glGetShaderInfoLog(shader) }
    return shader
  }
}

/** Maps window pixels, with y pointing down, to OpenGL's clip space. */
private val VERTEX_SHADER = """
  attribute vec2 position;
  attribute vec2 textureCoordinate;
  uniform vec2 viewport;
  varying vec2 coordinate;
  void main() {
    coordinate = textureCoordinate;
    vec2 clip = position / viewport * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  }
""".trimIndent()

// Medium precision can't address every pixel of a full-screen texture.
private val FRAGMENT_SHADER = """
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  uniform sampler2D image;
  uniform float opacity;
  varying vec2 coordinate;
  void main() {
    gl_FragColor = texture2D(image, coordinate) * opacity;
  }
""".trimIndent()

/** "Loading JS bundle", halfway between the scaled app's bottom edge and the screen's bottom edge. */
private class LabelDrawable(style: DevStyle) : Drawable() {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)

  init {
    paint.color = Color.WHITE
    paint.textSize = style.sp(14f)
    paint.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    paint.textAlign = Paint.Align.CENTER
  }

  /** The top and bottom of the text, so it can be drawn into a texture of its own. */
  val lineTop get() = baseline + paint.fontMetrics.top
  val lineBottom get() = baseline + paint.fontMetrics.bottom

  private val baseline: Float
    get() {
      val centerY = bounds.top + bounds.height() * (3 + SCALE) / 4
      return centerY - (paint.ascent() + paint.descent()) / 2
    }

  override fun draw(canvas: Canvas) {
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
