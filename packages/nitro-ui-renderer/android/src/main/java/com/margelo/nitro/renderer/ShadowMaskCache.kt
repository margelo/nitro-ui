package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.util.LruCache
import android.view.View
import com.margelo.nitroui.runtime.R

internal class ShadowMaskCache private constructor() {
  private data class Geometry(
    val width: Int,
    val height: Int,
    val silhouette: RectF,
    val radii: List<Float>,
    val density: Float,
    val blur: Float,
  )

  private val masks = object : LruCache<Geometry, Bitmap>(1024 * 1024) {
    override fun sizeOf(key: Geometry, value: Bitmap): Int = value.allocationByteCount
  }

  fun get(
    sourceWidth: Int,
    sourceHeight: Int,
    silhouette: RectF,
    radii: FloatArray,
    density: Float,
    blur: Float,
  ): Bitmap {
    // The local silhouette belongs to this raster request. The caller never mutates it after this call.
    val corners = radii.toList()
    val key = Geometry(sourceWidth, sourceHeight, silhouette, corners, density, blur)
    val existing = masks.get(key)
    if (existing != null) return existing
    val mask = Bitmap.createBitmap(sourceWidth, sourceHeight, Bitmap.Config.ALPHA_8)
    mask.density = Bitmap.DENSITY_NONE
    val raster = Canvas(mask)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.color = Color.BLACK
    if (blur > 0) paint.maskFilter = BlurMaskFilter(blur, BlurMaskFilter.Blur.NORMAL)
    val path = roundedPath(silhouette, radii)
    raster.drawPath(path, paint)

    // An evicted bitmap may still be referenced by an active RenderNode display list.
    if (mask.allocationByteCount <= masks.maxSize()) masks.put(key, mask)
    return mask
  }

  companion object {
    fun forRoot(root: View): ShadowMaskCache {
      val existing = root.getTag(R.id.nitro_ui_shadow_masks) as? ShadowMaskCache
      if (existing != null) return existing
      val cache = ShadowMaskCache()
      root.setTag(R.id.nitro_ui_shadow_masks, cache)
      return cache
    }
  }
}
