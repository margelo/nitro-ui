package com.margelo.nitro.renderer

class HybridLinearGradient private constructor(
  private val gradient: GradientBackground,
  override val nativeState: ViewState,
) : HybridLinearGradientSpec(), NativeView, ViewOperations by nativeState {
  private var needsUpdate = true

  init {
    nativeState.bind(this)
  }

  override var colors = doubleArrayOf()
    set(value) {
      field = value
      needsUpdate = true
    }
  override var locations: DoubleArray? = null
    set(value) {
      field = value
      needsUpdate = true
    }
  override var start = Point(0.5, 0.0)
    set(value) {
      field = value
      needsUpdate = true
    }
  override var end = Point(0.5, 1.0)
    set(value) {
      field = value
      needsUpdate = true
    }

  override fun afterUpdate() {
    nativeState.afterUpdate()
    if (needsUpdate == false) return
    require(colors.size >= 2) { "Linear gradients require at least two colors." }
    val nativeColors = IntArray(colors.size) { index -> ViewState.colorToArgb(colors[index]) }
    val positions = locations
    val nativePositions: FloatArray?
    if (positions == null) {
      nativePositions = null
    } else {
      require(positions.size == colors.size) { "Gradient locations must match the number of colors." }
      var previous = 0.0
      nativePositions = FloatArray(positions.size) { index ->
        val position = positions[index]
        require(position.isFinite() && position >= previous && position <= 1) {
          "Gradient locations must be ascending values between zero and one."
        }
        previous = position
        position.toFloat()
      }
    }
    val coordinates = doubleArrayOf(start.x, start.y, end.x, end.y)
    for (coordinate in coordinates) {
      val value = coordinate.toFloat()
      require(value.isFinite()) { "Gradient coordinates must be finite." }
    }
    gradient.update(nativeColors, nativePositions, start, end)
    needsUpdate = false
  }

  companion object : HybridLinearGradientSpec.Companion {
    override fun constructor(): HybridLinearGradient {
      val view = NitroViewGroup(AndroidHost.context)
      val gradient = GradientBackground()
      val state = ViewState(view, backgroundContent = gradient)
      return HybridLinearGradient(gradient, state)
    }
  }
}
