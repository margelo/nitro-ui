package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.HardwareRenderer
import android.graphics.Outline
import android.graphics.PixelFormat
import android.graphics.PorterDuff
import android.graphics.RenderNode
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.hardware.HardwareBuffer
import android.media.ImageReader
import android.os.Build
import android.os.SystemClock
import android.os.Trace
import android.text.TextUtils
import android.view.View
import android.view.ViewTreeObserver
import android.widget.ImageView
import android.widget.TextView
import androidx.annotation.RequiresApi
import com.margelo.nitroui.runtime.R
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Draws common kinds of content into an offscreen surface while the main thread builds the first screen.
 *
 * Android compiles a GPU pipeline the first time a kind of draw reaches the render thread and keeps it in a
 * per-app disk cache. On the first launch after an install or update that cache is empty, so the first screen
 * waits for every pipeline it needs. All renderers of a process share one GPU context, so pipelines compiled
 * for this offscreen frame are ready when the window draws.
 */
object ShaderWarmup {
  private val started = AtomicBoolean()

  /**
   * Call on the main thread once [window] is attached. The warm-up steps aside whenever the window has a frame
   * to draw, so it only uses render thread time the app does not need.
   */
  fun start(window: View) {
    if (Build.VERSION.SDK_INT < 29) return
    if (!started.compareAndSet(false, true)) return
    val context = window.context
    val gate = WindowGate()
    val onPreDraw = ViewTreeObserver.OnPreDrawListener {
      gate.set(true)
      window.viewTreeObserver.registerFrameCommitCallback { gate.set(false) }
      true
    }
    window.viewTreeObserver.addOnPreDrawListener(onPreDraw)
    val thread = Thread({
      try {
        run(context, gate)
      } catch (error: Throwable) {
        // The warm-up only saves time. The window compiles whatever is missing.
      } finally {
        window.post { window.viewTreeObserver.removeOnPreDrawListener(onPreDraw) }
      }
    }, "NitroShaderWarmup")
    thread.start()
  }

  /** Closed from the moment the window starts a frame until the render thread has drawn it. */
  private class WindowGate {
    private val lock = Object()
    private var drawing = false

    fun set(value: Boolean) = synchronized(lock) {
      drawing = value
      lock.notifyAll()
    }

    fun await() = synchronized(lock) {
      // A cancelled draw never reports a commit, so do not wait forever.
      val deadline = SystemClock.uptimeMillis() + MAX_WAIT_MS
      while (drawing) {
        val left = deadline - SystemClock.uptimeMillis()
        if (left <= 0) break
        lock.wait(left)
      }
    }
  }

  @RequiresApi(29)
  private fun run(context: Context, gate: WindowGate) {
    Trace.beginSection("NitroShaderWarmup")
    val scene = Scene(context)
    val size = scene.cell * COLUMNS
    val reader = ImageReader.newInstance(
      size, size, PixelFormat.RGBA_8888, 2,
      HardwareBuffer.USAGE_GPU_COLOR_OUTPUT or HardwareBuffer.USAGE_GPU_SAMPLED_IMAGE,
    )
    val renderer = HardwareRenderer()
    try {
      val root = RenderNode("Shader warm-up")
      root.setPosition(0, 0, size, size)
      renderer.setSurface(reader.surface)
      renderer.setContentRoot(root)
      // The main thread waits for the render thread while it sets up the window, and the window's frames queue
      // behind a warm-up frame. Small frames keep both waits short.
      val parts = scene.parts()
      for (chunk in parts.chunked(PARTS_PER_FRAME)) {
        gate.await()
        val canvas = root.beginRecording()
        canvas.drawColor(Color.WHITE)
        for (part in chunk) part(canvas)
        root.endRecording()
        val request = renderer.createRenderRequest()
        request.setWaitForPresent(true)
        request.syncAndDraw()
        reader.acquireLatestImage()?.close()
      }
    } finally {
      renderer.destroy()
      reader.close()
      Trace.endSection()
    }
  }

  private const val COLUMNS = 4
  private const val PARTS_PER_FRAME = 1
  private const val MAX_WAIT_MS = 100L

  @RequiresApi(29)
  private class Scene(private val context: Context) {
    private val density = context.resources.displayMetrics.density
    // Real sizes matter: a small rounded rectangle degenerates into a circle, and a small shadow into one slice.
    val cell = (72 * density).toInt()
    private val radius = 8f * density
    private val uneven = floatArrayOf(radius, radius, 0f, 0f, radius, radius, radius, radius)
    private var slot = 0

    fun parts(): List<(Canvas) -> Unit> {
      val opaque = Bitmap.createBitmap(64, 48, Bitmap.Config.ARGB_8888)
      opaque.eraseColor(Color.GRAY)
      opaque.setHasAlpha(false)
      val translucent = Bitmap.createBitmap(64, 48, Bitmap.Config.ARGB_8888)
      translucent.eraseColor(0x80336699.toInt())
      val vector = context.getDrawable(R.drawable.nitro_ui_shader_warmup)!!
      val crop = ImageView.ScaleType.CENTER_CROP
      val contain = ImageView.ScaleType.FIT_CENTER
      val stretch = ImageView.ScaleType.FIT_XY
      val center = ImageView.ScaleType.CENTER

      // The warm-up rarely finishes before the first screen draws, so the order decides what is ready in time.
      // This order is how many pipelines of a chat screen each part covered on a Pixel 8a, most first.
      return listOf(
        { if (Build.VERSION.SDK_INT >= 31) shadow(it, uneven, 0.5) },
        { if (Build.VERSION.SDK_INT >= 31) shadow(it, FloatArray(8) { radius }, 3.0) },
        { draw(it, label("Alpha"), alpha = 0.5f) },
        { draw(it, image(BitmapDrawable(null, opaque), crop), alpha = 0.5f) },
        { draw(it, image(vector.constantState!!.newDrawable(), contain, Color.RED), alpha = 0.5f) },
        { draw(it, background(radius, null, 1), alpha = 0.5f) },
        { draw(it, label("Warm up 0123")) },
        { draw(it, label("\uD83D\uDE00\uD83D\uDC4D")) },
        { draw(it, image(BitmapDrawable(null, opaque), crop)) },
        { draw(it, image(BitmapDrawable(null, opaque), stretch)) },
        { draw(it, image(BitmapDrawable(null, opaque), center)) },
        { draw(it, image(BitmapDrawable(null, translucent), contain)) },
        { draw(it, image(BitmapDrawable(null, translucent), contain, Color.RED)) },
        { draw(it, image(vector.constantState!!.newDrawable(), contain)) },
        { draw(it, image(vector.constantState!!.newDrawable(), contain, Color.RED)) },
        { draw(it, image(vector.constantState!!.newDrawable(), stretch, Color.RED)) },
        { draw(it, image(vector.constantState!!.newDrawable(), crop)) },
        { draw(it, background(0f, uneven, 0)) },
        { pathClipped(it, background(0f, null, 0)) },
        { pathClipped(it, label("Path")) },
        { pathClipped(it, image(BitmapDrawable(null, opaque), crop)) },
        { draw(it, image(BitmapDrawable(null, opaque), crop), clip = background(radius, null, 0)) },
        { draw(it, background(0f, uneven, 1)) },
        { draw(it, background(0f, null, 0)) },
        { draw(it, background(radius, null, 0)) },
        { draw(it, background(radius, null, 1)) },
        { draw(it, background(radius, null, 0, 0x40000000)) },
        { draw(it, label("Clipped"), clip = background(radius, null, 0)) },
        { draw(it, background(0f, null, 0), clip = background(radius, null, 0)) },
      )
    }

    private fun pathClipped(canvas: Canvas, content: View) {
      val node = next()
      val recording = node.beginRecording()
      ContentClip().apply(recording, cell, cell, uneven)
      layout(content)
      content.draw(recording)
      node.endRecording()
      canvas.drawRenderNode(node)
    }

    @RequiresApi(31)
    private fun shadow(canvas: Canvas, radii: FloatArray, blur: Double) {
      val inset = cell / 6
      val size = cell - 2 * inset
      val shadow = BoxShadowOptions(0.0, 0.5, blur, 0.0, 0x00000040.toDouble(), false)
      val renderer = BoxShadowRenderer(arrayOf(shadow), false)
      renderer.update(size, size, View(context), 0, radii, density)
      val node = next()
      val recording = node.beginRecording()
      recording.translate(inset.toFloat(), inset.toFloat())
      renderer.drawOutsets(recording)
      node.endRecording()
      canvas.drawRenderNode(node)
    }

    private fun background(cornerRadius: Float, radii: FloatArray?, stroke: Int, color: Int = 0xff3478f6.toInt()): View {
      val drawable = GradientDrawable()
      drawable.setColor(color)
      if (radii != null) drawable.cornerRadii = radii else drawable.cornerRadius = cornerRadius
      if (stroke > 0) drawable.setStroke(stroke, Color.BLACK)
      val view = View(context)
      view.background = drawable
      return view
    }

    private fun label(text: String): View {
      val label = TextView(context)
      label.setTextColor(Color.BLACK)
      label.textSize = 17f
      label.includeFontPadding = false
      label.ellipsize = TextUtils.TruncateAt.END
      label.text = text
      return label
    }

    private fun image(drawable: Drawable, scale: ImageView.ScaleType, tint: Int? = null): View {
      val view = ImageView(context)
      view.scaleType = scale
      view.setImageDrawable(drawable)
      if (tint != null) view.setColorFilter(tint, PorterDuff.Mode.SRC_IN)
      return view
    }

    private fun layout(view: View) {
      val spec = View.MeasureSpec.makeMeasureSpec(cell, View.MeasureSpec.EXACTLY)
      view.measure(spec, spec)
      view.layout(0, 0, cell, cell)
    }

    private fun next(): RenderNode {
      val node = RenderNode("Shader warm-up cell")
      val left = (slot % COLUMNS) * cell
      val top = (slot / COLUMNS % COLUMNS) * cell
      slot += 1
      node.setPosition(left, top, left + cell, top + cell)
      return node
    }

    /** Records the view the way a hardware-accelerated parent would: into its own RenderNode. */
    private fun draw(canvas: Canvas, view: View, clip: View? = null, alpha: Float = 1f) {
      layout(view)
      val node = next()
      val recording = node.beginRecording()
      if (clip == null) {
        view.draw(recording)
      } else {
        layout(clip)
        clip.draw(recording)
        val child = RenderNode("Shader warm-up child")
        child.setPosition(0, 0, cell, cell)
        val inner = child.beginRecording()
        view.draw(inner)
        child.endRecording()
        recording.drawRenderNode(child)
      }
      node.endRecording()
      if (clip != null) {
        val bounds = Outline()
        clip.outlineProvider.getOutline(clip, bounds)
        node.setOutline(bounds)
        node.setClipToOutline(true)
      }
      if (alpha < 1f) {
        node.setAlpha(alpha)
        node.setHasOverlappingRendering(true)
      }
      canvas.drawRenderNode(node)
    }
  }
}
