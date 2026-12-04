package com.margelo.nitro.renderer

import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import androidx.annotation.RequiresApi

@RequiresApi(31)
internal fun createBackdropEffect(
  axis: BlurAxis,
  start: Float,
  end: Float,
  padding: Int,
  width: Int,
  height: Int,
): RenderEffect {
  if (start == end) return RenderEffect.createBlurEffect(start, start, Shader.TileMode.CLAMP)
  check(Build.VERSION.SDK_INT >= 33)
  val vertical = axis == BlurAxis.VERTICAL
  val extent = if (vertical) height else width
  // The second pass samples along equal-radius lines, so its input was blurred at the same radius.
  val alongGradient = progressivePass(vertical, vertical, start, end, padding, extent, isFinalPass = false)
  val acrossGradient = progressivePass(vertical, !vertical, start, end, padding, extent, isFinalPass = true)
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
  isFinalPass: Boolean,
): RenderEffect {
  val shader = RuntimeShader(PROGRESSIVE_BLUR)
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
      color += half(weight) * (content.eval(pixel - offset) + content.eval(pixel + offset));
      weightSum += 2.0 * weight;
    }
    return color * (opacity / half(weightSum));
  }
"""
