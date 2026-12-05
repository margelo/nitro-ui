package com.margelo.nitro.renderer

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import kotlin.math.ceil

/** Rasterize the corners and straight edges once, stretching only constant cross-sections. */
internal class ShadowMask(
  private val pixels: Rect,
  private val shape: RectF,
  private val radii: FloatArray,
  private val sigma: Float,
  private val blur: Float,
  private val color: Int,
) {
  fun record(canvas: Canvas, cache: ShadowMaskCache, density: Float) {
    val width = pixels.width()
    val height = pixels.height()
    val margin = ceil(4f * sigma).toInt() + 2
    val leftRadius = maxOf(radii[0], radii[6])
    val rightRadius = maxOf(radii[2], radii[4])
    val topRadius = maxOf(radii[1], radii[3])
    val bottomRadius = maxOf(radii[5], radii[7])
    val left = ceil(shape.left - pixels.left + leftRadius).toInt() + margin
    val right = ceil(pixels.right - shape.right + rightRadius).toInt() + margin
    val top = ceil(shape.top - pixels.top + topRadius).toInt() + margin
    val bottom = ceil(pixels.bottom - shape.bottom + bottomRadius).toInt() + margin
    val xs = cuts(width, left, right)
    val ys = cuts(height, top, bottom)
    val sourceWidth = xs.first.last()
    val sourceHeight = ys.first.last()
    val removedWidth = width - sourceWidth
    val removedHeight = height - sourceHeight
    val silhouette = RectF(shape)
    silhouette.offset(-pixels.left.toFloat(), -pixels.top.toFloat())
    silhouette.right -= removedWidth.toFloat()
    silhouette.bottom -= removedHeight.toFloat()
    val mask = cache.get(sourceWidth, sourceHeight, silhouette, radii, density, blur)

    val blit = Paint()
    blit.isFilterBitmap = false
    blit.color = color
    val src = Rect()
    val dst = Rect()
    for (row in 0 until ys.first.lastIndex) {
      for (column in 0 until xs.first.lastIndex) {
        src.set(xs.first[column], ys.first[row], xs.first[column + 1], ys.first[row + 1])
        dst.set(xs.second[column], ys.second[row], xs.second[column + 1], ys.second[row + 1])
        canvas.drawBitmap(mask, src, dst, blit)
      }
    }
  }

  private fun cuts(size: Int, leading: Int, trailing: Int): Pair<IntArray, IntArray> {
    val stretch = size - leading - trailing
    if (stretch <= 1) {
      val edges = intArrayOf(0, size)
      return Pair(edges, edges)
    }
    val source = intArrayOf(0, leading, leading + 1, leading + 1 + trailing)
    val dest = intArrayOf(0, leading, size - trailing, size)
    return Pair(source, dest)
  }
}
