package com.margelo.nitro.renderer

import androidx.annotation.Keep

@Keep
internal object BackdropBoxBlur {
  @JvmStatic
  external fun filter(pixels: IntArray, width: Int, height: Int, sigmas: FloatArray, vertical: Boolean)
}
