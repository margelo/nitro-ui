package com.margelo.nitro.widgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import org.json.JSONArray
import org.json.JSONObject

/** Draws what Glance has no view for, such as rings, gauges, charts and gradients, into bitmaps. */
internal object NitroDrawing {
  private fun pixels(context: Context, dp: Double) = (dp * context.resources.displayMetrics.density).toInt().coerceIn(1, 1024)

  fun ring(context: Context, fraction: Float, color: Color, track: Color, sizeDp: Double): Bitmap {
    val size = pixels(context, sizeDp)
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val stroke = size * 0.12f
    val bounds = RectF(stroke / 2, stroke / 2, size - stroke / 2, size - stroke / 2)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = stroke
      strokeCap = Paint.Cap.ROUND
    }
    paint.color = track.toArgb()
    canvas.drawArc(bounds, 0f, 360f, false, paint)
    paint.color = color.toArgb()
    canvas.drawArc(bounds, -90f, 360f * fraction, false, paint)
    return bitmap
  }

  fun chart(context: Context, kind: String, points: JSONArray, color: Color, widthDp: Double, heightDp: Double): Bitmap {
    val width = pixels(context, widthDp)
    val height = pixels(context, heightDp)
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val count = points.length()
    if (count == 0) return bitmap
    val values = List(count) { points.getJSONObject(it).optDouble("value", 0.0) }.filter { it.isFinite() }
    if (values.isEmpty()) return bitmap
    val minValue = minOf(0.0, values.minOrNull() ?: 0.0)
    val maxValue = maxOf(values.maxOrNull() ?: 0.0, minValue + 1e-9)
    val span = (maxValue - minValue).coerceAtLeast(1e-9)
    val canvas = Canvas(bitmap)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color.toArgb() }
    val step = width.toFloat() / values.size
    val inset = (pixels(context, 4.0).toFloat()).coerceAtMost(height / 4f)
    val drawableHeight = (height - inset * 2f).coerceAtLeast(1f)
    fun y(value: Double) = (height - inset - ((value - minValue) / span) * drawableHeight).toFloat()
    val baseline = y(0.0)
    when (kind) {
      "bar" -> values.forEachIndexed { index, value ->
        val left = index * step + step * 0.15f
        val top = minOf(y(value), baseline)
        val bottom = maxOf(y(value), baseline)
        canvas.drawRoundRect(RectF(left, top, left + step * 0.7f, bottom), step * 0.1f, step * 0.1f, paint)
      }
      "point" -> values.forEachIndexed { index, value ->
        canvas.drawCircle(index * step + step / 2, y(value), (step * 0.12f).coerceAtLeast(3f), paint)
      }
      else -> {
        if (values.size == 1 && kind != "area") {
          canvas.drawCircle(step / 2, y(values[0]), pixels(context, 3.0).toFloat(), paint)
          return bitmap
        }
        val path = Path()
        values.forEachIndexed { index, value ->
          val x = index * step + step / 2
          if (index == 0) path.moveTo(x, y(value)) else path.lineTo(x, y(value))
        }
        if (kind == "area") {
          path.lineTo((values.size - 1) * step + step / 2, baseline)
          path.lineTo(step / 2, baseline)
          path.close()
          paint.alpha = 140
          canvas.drawPath(path, paint)
        } else {
          paint.style = Paint.Style.STROKE
          paint.strokeWidth = pixels(context, 2.0).toFloat()
          paint.strokeJoin = Paint.Join.ROUND
          canvas.drawPath(path, paint)
        }
      }
    }
    return bitmap
  }

  /** A small gradient that the image view stretches over the view. Radial and angular gradients draw as linear ones. */
  fun gradient(context: Context, gradient: JSONObject, resolvedColors: IntArray? = null): Bitmap {
    val size = 64
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val names = gradient.optJSONArray("colors") ?: JSONArray()
    val colors = resolvedColors
      ?: IntArray(names.length()) { index ->
        val raw = names.getString(index)
        val resolved = NitroColors.splitDynamic(raw)?.first ?: raw
        NitroColors.parse(resolved) ?: NitroColors.named(resolved)
      }
    if (colors.isEmpty()) return bitmap
    if (colors.size == 1) {
      bitmap.eraseColor(colors[0])
      return bitmap
    }
    val stopsArray = gradient.optJSONArray("stops")
    val stops = if (stopsArray != null && stopsArray.length() == colors.size) FloatArray(colors.size) { stopsArray.getDouble(it).toFloat() } else null
    val start = unitPoint(gradient.optString("startPoint", "top"))
    val end = unitPoint(gradient.optString("endPoint", "bottom"))
    val paint = Paint().apply {
      shader = LinearGradient(start.first * size, start.second * size, end.first * size, end.second * size, colors, stops, Shader.TileMode.CLAMP)
    }
    Canvas(bitmap).drawRect(0f, 0f, size.toFloat(), size.toFloat(), paint)
    return bitmap
  }

  private fun unitPoint(name: String): Pair<Float, Float> = when (name) {
    "topLeading" -> 0f to 0f
    "top" -> 0.5f to 0f
    "topTrailing" -> 1f to 0f
    "leading" -> 0f to 0.5f
    "trailing" -> 1f to 0.5f
    "bottomLeading" -> 0f to 1f
    "bottom" -> 0.5f to 1f
    "bottomTrailing" -> 1f to 1f
    else -> 0.5f to 0.5f
  }
}

/** Parses widget colors into ARGB, matching the iOS names. */
internal object NitroColors {
  fun splitDynamic(name: String): Pair<String, String>? {
    if (!name.startsWith("dynamic:")) return null
    val body = name.substring("dynamic:".length)
    val separator = body.indexOf('|')
    if (separator <= 0 || separator >= body.length - 1) return null
    return body.substring(0, separator) to body.substring(separator + 1)
  }

  fun parse(name: String): Int? {
    if (!name.startsWith("#")) return null
    val hex = name.substring(1)
    if ((hex.length != 6 && hex.length != 8) || !hex.all { it.isDigit() || it.lowercaseChar() in 'a'..'f' }) return null
    val value = hex.toLong(16)
    // Widget colors put alpha last, as #RRGGBBAA. Android puts it first.
    return if (hex.length == 6) (0xFF000000 or value).toInt() else (((value and 0xFF) shl 24) or (value ushr 8)).toInt()
  }

  /** iOS system colors, so a widget looks the same on both platforms. Unknown names are transparent. */
  fun named(name: String): Int = when (name) {
    "red" -> 0xFFFF3B30
    "orange" -> 0xFFFF9500
    "yellow" -> 0xFFFFCC00
    "green" -> 0xFF34C759
    "mint" -> 0xFF00C7BE
    "teal" -> 0xFF30B0C7
    "blue" -> 0xFF007AFF
    "indigo" -> 0xFF5856D6
    "purple" -> 0xFFAF52DE
    "pink" -> 0xFFFF2D55
    "gray" -> 0xFF8E8E93
    "white" -> 0xFFFFFFFF
    "black" -> 0xFF000000
    "primary" -> 0xFF000000
    "secondary" -> 0x993C3C43
    "tertiary" -> 0x4D3C3C43
    "accent" -> 0xFF007AFF
    "background" -> 0xFFFFFFFF
    else -> 0x00000000L
  }.toInt()
}
