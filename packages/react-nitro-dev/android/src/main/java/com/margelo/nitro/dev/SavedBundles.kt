package com.margelo.nitro.dev

import java.io.File
import java.net.URLDecoder
import java.util.UUID

/** Keeps the latest complete pair of scripts from each dev server. */
internal object SavedBundles {
  class Entry(val serverURL: String, val savedAt: Long, val size: Long)

  class Files(val client: File, val app: File)

  lateinit var directory: File

  fun save(client: File, app: File, serverURL: String) {
    val server = directory.resolve(key(serverURL))
    val previous = server.resolve("current").takeIf { it.isFile }?.readText()
    val version = UUID.randomUUID().toString()
    val pair = server.resolve(version)
    pair.mkdirs()
    try {
      client.copyTo(pair.resolve("client.js"))
      app.copyTo(pair.resolve("app.js"))
      // Readers see the old pair until both new files are ready.
      val current = server.resolve("current.part")
      current.writeText(version)
      check(current.renameTo(server.resolve("current"))) { "Could not save the bundle for $serverURL." }
    } catch (error: Exception) {
      pair.deleteRecursively()
      throw error
    }
    // Keep the prior pair while a runtime may still have its files mapped.
    for (old in server.listFiles { file -> file.isDirectory }.orEmpty()) {
      if (old.name != version && old.name != previous) old.deleteRecursively()
    }
  }

  fun files(serverURL: String): Files? {
    val server = directory.resolve(key(serverURL))
    val current = server.resolve("current")
    if (current.isFile == false) return null
    val pair = server.resolve(current.readText())
    val client = pair.resolve("client.js")
    val app = pair.resolve("app.js")
    if (client.isFile == false || app.isFile == false) return null
    return Files(client, app)
  }

  fun list(): List<Entry> {
    val servers = directory.listFiles { file -> file.isDirectory }.orEmpty()
    return servers.mapNotNull { server ->
      val serverURL = URLDecoder.decode(server.name, "UTF-8")
      val pair = files(serverURL) ?: return@mapNotNull null
      Entry(serverURL, pair.app.lastModified(), pair.app.length())
    }.sortedByDescending { it.savedAt }
  }

  /** Percent-encodes everything but letters and digits, so a URL makes one directory name. */
  private fun key(serverURL: String): String =
    buildString {
      for (byte in serverURL.toByteArray()) {
        val char = byte.toInt().toChar()
        if (char in 'a'..'z' || char in 'A'..'Z' || char in '0'..'9') append(char) else append("%%%02X".format(byte.toInt() and 0xFF))
      }
    }
}
