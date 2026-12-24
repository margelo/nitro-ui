package com.margelo.nitro.renderer

import android.content.res.Resources
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable

internal sealed interface ImageContent {
  val width: Int
  val height: Int
  val memorySize: Long

  fun pixels(): Bitmap

  fun drawable(): Drawable

  class Pixels(private val bitmap: Bitmap) : ImageContent {
    override val width = bitmap.width
    override val height = bitmap.height
    override val memorySize = bitmap.allocationByteCount.toLong()
    // A hardware bitmap's pixels live in a graphics buffer. Reading them or drawing them on a software canvas
    // throws, so those callers get a heap copy read back from the GPU the first time they ask.
    private val readable by lazy {
      if (bitmap.config != Bitmap.Config.HARDWARE) return@lazy bitmap
      val copy = bitmap.copy(Bitmap.Config.ARGB_8888, false)
      checkNotNull(copy) { "Could not read the image's pixels back from its graphics buffer." }
    }

    override fun pixels() = readable

    // Drawables of one image share its state, as resource drawables do. Views that tint or fade a drawable mutate
    // it first, which gives it a copy. A new state makes a Paint, which costs more than the rest of a rebind.
    private val state by lazy {
      val prototype = BitmapDrawable(null, bitmap)
      checkNotNull(prototype.constantState) { "A bitmap drawable has no constant state." }
    }

    override fun drawable(): Drawable {
      val drawable = state.newDrawable()
      // The target density belongs to each drawable, not to the shared state.
      if (drawable is BitmapDrawable) drawable.setTargetDensity(bitmap.density)
      return drawable
    }
  }

  class Resource(drawable: Drawable, private val resources: Resources) : ImageContent {
    private val state =
      checkNotNull(drawable.constantState) {
        "Image resources must support independent drawable instances."
      }
    override val width = drawable.intrinsicWidth
    override val height = drawable.intrinsicHeight
    override val memorySize = width.toLong() * height * 4
    private val bitmap by lazy {
      val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(bitmap)
      val source = drawable()
      source.setBounds(0, 0, width, height)
      source.draw(canvas)
      bitmap
    }

    init {
      require(width > 0 && height > 0) { "The drawable has no intrinsic image size." }
    }

    override fun pixels() = bitmap

    override fun drawable(): Drawable = state.newDrawable(resources)
  }
}
