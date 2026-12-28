package com.margelo.nitro.renderer

import android.graphics.Typeface

/** The fonts that `FontAsset` names, for native views the renderer does not draw, such as navigation bars. */
object FontAssets {
  /**
   * The font bundled with the app or delivered over the air under [name], or null while it is still downloading.
   * Throws when the app has no such font. Call it on the main thread.
   */
  fun font(name: String): Typeface? = AssetFonts.load(name, null)
}
