package com.margelo.nitro.renderer

import android.graphics.Typeface
import java.io.File
import java.nio.ByteBuffer

internal object AssetFonts {
  // Labels and registration both run on the main Looper.
  private val registered = mutableMapOf<String, Typeface>()

  fun registerFont(name: String, data: ByteBuffer) {
    // Typeface reads fonts from files, not from memory.
    val directory = File(AndroidHost.context.cacheDir, "fonts")
    directory.mkdirs()
    val file = File(directory, name)
    file.outputStream().channel.use { channel -> channel.write(data.duplicate()) }
    registered[name] = Typeface.createFromFile(file)
  }

  fun load(name: String): Typeface {
    registered[name]?.let { return it }
    val context = AndroidHost.context
    val resources = context.resources
    val id = resources.getIdentifier(name, "font", context.packageName)
    if (id != 0) return resources.getFont(id)
    val otaFile = OTAAssetRegistry.provider?.resolveFont(name)
    if (otaFile != null) {
      val typeface = Typeface.createFromFile(otaFile)
      registered[name] = typeface
      return typeface
    }
    throw IllegalArgumentException(
      "Font asset $name is missing from the app's resources. Import the font file and rebuild the app."
    )
  }

  internal fun clearCache() {
    registered.clear()
  }
}
