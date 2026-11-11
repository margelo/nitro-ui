package com.margelo.nitro.renderer

import android.graphics.Typeface

internal object AssetFonts {
  fun load(name: String): Typeface {
    val context = AndroidHost.context
    val resources = context.resources
    val id = resources.getIdentifier(name, "font", context.packageName)
    require(id != 0) { "Font asset $name is missing from the app's resources. Import the font file and rebuild the app." }
    return resources.getFont(id)
  }
}
