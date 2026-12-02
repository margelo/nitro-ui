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

    override fun pixels() = bitmap

    override fun drawable(): Drawable {
      val drawable = BitmapDrawable(null, bitmap)
      drawable.setTargetDensity(bitmap.density)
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
