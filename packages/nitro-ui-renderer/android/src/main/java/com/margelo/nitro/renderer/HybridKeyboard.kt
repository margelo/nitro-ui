package com.margelo.nitro.renderer

import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.resolved

class HybridKeyboard : HybridKeyboardSpec() {
  override fun dismiss(options: KeyboardDismissOptions?): Promise<Unit> =
    AndroidHost.keyboardDismissal?.dismiss(
      animated = options?.animated ?: true,
      keepFocus = options?.keepFocus ?: false,
    ) ?: Promise.resolved()

  companion object : HybridKeyboardSpec.Companion {
    override fun constructor() = HybridKeyboard()
  }
}
