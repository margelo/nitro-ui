package com.margelo.nitro.renderer

import android.graphics.Typeface
import java.io.File
import java.nio.ByteBuffer
import java.util.WeakHashMap

internal object AssetFonts {
  // Labels and registration both run on the main Looper.
  private val registered = mutableMapOf<String, Typeface>()
  // The labels that show the system font until their expected font is registered.
  private val waiting = mutableMapOf<String, WeakHashMap<HybridLabel, Unit>>()

  fun hasResource(name: String): Boolean = resourceId(name) != 0

  fun expectFont(name: String) {
    waiting.getOrPut(name) { WeakHashMap() }
  }

  fun registerFont(name: String, data: ByteBuffer) {
    // Typeface reads fonts from files, not from memory.
    val directory = File(AndroidHost.context.cacheDir, "fonts")
    directory.mkdirs()
    val file = File(directory, name)
    file.outputStream().channel.use { channel -> channel.write(data.duplicate()) }
    registered[name] = Typeface.createFromFile(file)
    val labels = waiting.remove(name) ?: return
    for (label in labels.keys) label.fontRegistered()
  }

  /** Returns null while the font is still downloading, and updates [label] once it arrives. */
  fun load(name: String, label: HybridLabel): Typeface? {
    registered[name]?.let { return it }
    val labels = waiting[name]
    if (labels != null) {
      labels[label] = Unit
      return null
    }
    val id = resourceId(name)
    require(id != 0) { "Font asset $name is missing from the app's resources. Import the font file and rebuild the app." }
    return AndroidHost.context.resources.getFont(id)
  }

  private fun resourceId(name: String): Int {
    val context = AndroidHost.context
    return context.resources.getIdentifier(name, "font", context.packageName)
  }
}
