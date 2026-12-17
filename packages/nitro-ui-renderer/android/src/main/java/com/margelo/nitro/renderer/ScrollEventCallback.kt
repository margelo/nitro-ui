package com.margelo.nitro.renderer

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI

internal fun Callback<(ScrollEvent) -> Unit>.reportScroll(x: Long, y: Long, density: Float) {
  val scale = density.toDouble()
  val offset = Point(x / scale, y / scale)
  val event = ScrollEvent(offset)
  callOnUI(event)
}
