package com.margelo.nitro.renderer

import android.graphics.RectF
import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import androidx.annotation.RequiresApi
import kotlin.math.max
import kotlin.math.min

/**
 * The blur for radii `start` to `end` in window pixels, applied to the backdrop after it was reduced by
 * `downscale`. `padding`, `width` and `height` are in reduced pixels. A progressive blur samples only within
 * `source`, the source's area in the same pixels, and repeats its edge beyond it.
 */
@RequiresApi(31)
internal fun createBackdropEffect(
  axis: BlurAxis,
  start: Float,
  end: Float,
  downscale: Float,
  padding: Int,
  width: Int,
  height: Int,
  source: RectF,
): RenderEffect {
  if (start == end) return RenderEffect.createBlurEffect(start / downscale, start / downscale, Shader.TileMode.CLAMP)
  check(Build.VERSION.SDK_INT >= 33)
  val vertical = axis == BlurAxis.VERTICAL
  val extent = if (vertical) height else width
  // The shader's Gaussian reaches three sigmas. Give it the sigma that RenderEffect uses for the same radius.
  val from = 3f * backdropSigma(start, downscale) / downscale
  val to = 3f * backdropSigma(end, downscale) / downscale
  // The second pass samples along equal-radius lines, so its input was blurred at the same radius.
  val alongGradient = progressivePass(vertical, vertical, from, to, padding, extent, source, isFinalPass = false)
  val acrossGradient = progressivePass(vertical, !vertical, from, to, padding, extent, source, isFinalPass = true)
  return RenderEffect.createChainEffect(acrossGradient, alongGradient)
}

@RequiresApi(33)
private fun progressivePass(
  verticalGradient: Boolean,
  verticalPass: Boolean,
  start: Float,
  end: Float,
  padding: Int,
  extent: Int,
  source: RectF,
  isFinalPass: Boolean,
): RenderEffect {
  val shader = RuntimeShader(PROGRESSIVE_BLUR)
  // Keep the samples on the centers of the source's edge pixels or inside them. The input is transparent beyond the
  // source, which would fade the blur along its edge.
  val centerX = source.centerX()
  val centerY = source.centerY()
  shader.setFloatUniform(
    "sampleBounds",
    min(source.left + 0.5f, centerX),
    min(source.top + 0.5f, centerY),
    max(source.right - 0.5f, centerX),
    max(source.bottom - 0.5f, centerY),
  )
  shader.setFloatUniform("radiusRange", start, end)
  shader.setFloatUniform("gradientAxis", if (verticalGradient) 0f else 1f, if (verticalGradient) 1f else 0f)
  shader.setFloatUniform("sampleAxis", if (verticalPass) 0f else 1f, if (verticalPass) 1f else 0f)
  shader.setFloatUniform("gradientBounds", padding.toFloat(), extent.toFloat())
  shader.setIntUniform("isFinalPass", if (isFinalPass) 1 else 0)
  return RenderEffect.createRuntimeShaderEffect(shader, "content")
}

private const val PROGRESSIVE_BLUR = """
  uniform shader content;
  uniform float2 radiusRange;
  uniform float2 gradientAxis;
  uniform float2 sampleAxis;
  uniform float2 gradientBounds;
  uniform float4 sampleBounds;
  uniform int isFinalPass;

  half4 main(float2 pixel) {
    float position = dot(pixel, gradientAxis) - gradientBounds.x;
    float fraction = clamp(position / gradientBounds.y, 0.0, 1.0);
    float radius = mix(radiusRange.x, radiusRange.y, fraction);
    // At the sharp end, expose the full-resolution original under the downsampled effect.
    half opacity = isFinalPass == 1 ? half(min(radius, 1.0)) : 1.0;
    half4 color = content.eval(pixel);
    if (radius < 0.5) return color * opacity;

    float weightSum = 1.0;
    for (int step = 1; step <= 16; ++step) {
      float distance = float(step) / 16.0;
      float weight = exp(-4.5 * distance * distance);
      float2 offset = sampleAxis * (radius * distance);
      half4 before = content.eval(clamp(pixel - offset, sampleBounds.xy, sampleBounds.zw));
      half4 after = content.eval(clamp(pixel + offset, sampleBounds.xy, sampleBounds.zw));
      color += half(weight) * (before + after);
      weightSum += 2.0 * weight;
    }
    return color * (opacity / half(weightSum));
  }
"""
