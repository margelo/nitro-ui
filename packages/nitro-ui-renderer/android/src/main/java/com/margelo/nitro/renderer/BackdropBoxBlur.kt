package com.margelo.nitro.renderer

import android.graphics.Bitmap
import androidx.annotation.Keep

@Keep
internal object BackdropBoxBlur {
  /**
   * Blurs [width] by [height] premultiplied pixels of [input] from ([inputX], [inputY]) into the top left of [output],
   * with one sigma per row (vertical) or column from [sigmas], which may hold more. Before blurring, the border of the
   * covered area from [left] to [right] and [top] to [bottom], in output pixels, is repeated outward on the sides set
   * in [sides]: 1 left, 2 top, 4 right, 8 bottom.
   */
  @JvmStatic
  external fun filter(
    input: Bitmap,
    output: Bitmap,
    sigmas: FloatArray,
    vertical: Boolean,
    inputX: Int,
    inputY: Int,
    width: Int,
    height: Int,
    left: Int,
    top: Int,
    right: Int,
    bottom: Int,
    sides: Int,
  )
}
