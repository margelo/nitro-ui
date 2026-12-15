package com.margelo.nitro.renderer

// Test doubles for the symbols NitroScrollView.kt uses from the rest of the renderer.
enum class KeyboardDismissMode { NONE, ON_DRAG, INTERACTIVE }

class ViewState {
  internal val clipsContent: Boolean = false
}

object DismissRecorder {
  val calls = mutableListOf<KeyboardDismissMode>()
}

// Stands in for the real function in KeyboardDismissal.kt and records each call with its mode.
internal fun dismissKeyboardForDrag(mode: KeyboardDismissMode) {
  DismissRecorder.calls += mode
}
