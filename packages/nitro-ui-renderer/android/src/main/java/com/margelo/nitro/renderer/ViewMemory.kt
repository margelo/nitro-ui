package com.margelo.nitro.renderer

/**
 * Estimated Java and native bytes held until Hermes finalizes a view's JS wrapper.
 * Measured in Android Release on API 35 after unmount, with the wrapper still reachable.
 * Image pixels are counted by HybridImage. Scroll content reports its own container.
 */
internal object ViewMemory {
  const val VIEW = 17L * 1024
  const val LABEL = 20L * 1024
  const val TEXT_INPUT = 32L * 1024
  const val SCROLL_VIEW = 38L * 1024
  // Approximate the list shell with the scroll view estimate until measured separately.
  const val LIST_VIEW = SCROLL_VIEW
}
