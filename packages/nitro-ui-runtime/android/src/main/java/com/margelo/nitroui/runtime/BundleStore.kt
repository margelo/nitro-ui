package com.margelo.nitroui.runtime

import android.content.Context
import java.io.File
import java.io.IOException
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.util.UUID
import org.json.JSONObject

/** A bundle in a [BundleStore]. */
class StoredBundle(
  val id: String,
  /** Where the bundle came from, such as a dev server URL. */
  val source: String,
  /** The app build the bundle runs on. Another build may lack native code the bundle calls. */
  val appBuild: String,
  /** The version of each file, so an unchanged file isn't downloaded again. */
  val versions: Map<String, String>,
  val createdAt: Long,
  val directory: File,
) {
  fun file(name: String): File = directory.resolve(name)
}

/**
 * Keeps downloaded JavaScript bundles on disk, with one current bundle for each source.
 *
 * A bundle is downloaded into a staging folder and installed by renaming that folder, so a stored bundle is either
 * complete or absent. The store keeps the previous bundle of a source while a runtime may still map its files, and
 * removes older ones. [currentAppBuild] identifies the build of the app that is running.
 */
class BundleStore(val root: File, val currentAppBuild: String) {
  companion object {
    /** Identifies this build of the app. Installing another build changes it. */
    fun appBuild(context: Context): String =
      context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime.toString()
  }

  private val stagingFolders = root.resolve("Staging")

  /** The source's current bundle, or `null` when it has none or its files are missing. */
  fun current(source: String): StoredBundle? = currentBundle(sourceFolder(source))

  /** Every source's current bundle, newest first. */
  fun all(): List<StoredBundle> =
    root.listFiles { file -> file.isDirectory && file != stagingFolders }.orEmpty()
      .mapNotNull { folder -> currentBundle(folder) }
      .sortedByDescending { it.createdAt }

  /** Whether this build of the app can run the bundle. */
  fun runsOnThisBuild(bundle: StoredBundle): Boolean = bundle.appBuild == currentAppBuild

  /** Returns a new empty folder to download a bundle into, for [install]. */
  fun makeStagingFolder(): File {
    val staging = stagingFolders.resolve(UUID.randomUUID().toString())
    if (staging.mkdirs() == false) throw IOException("Could not create $staging.")
    return staging
  }

  /** Removes downloads that were never installed. Call it before any runtime maps staged files, as at launch. */
  fun removeStagingFolders() {
    stagingFolders.deleteRecursively()
  }

  /**
   * Moves a staged bundle into place and makes it the source's current bundle. [reused] names files that weren't
   * downloaded because an earlier bundle has them, which are linked into the new one.
   */
  fun install(staging: File, id: String, source: String, versions: Map<String, String>, reused: Map<String, File> = emptyMap()) {
    val folder = sourceFolder(source)
    val target = folder.resolve(id)
    val stored = bundle(target)
    if (stored != null) {
      // The same bundle is already stored, as after a download the manifest couldn't vouch for. It just ran on this
      // build.
      staging.deleteRecursively()
      markRunsOnThisBuild(stored)
    } else {
      for ((name, file) in reused) link(file, staging.resolve(name))
      writeManifest(staging, id, source, currentAppBuild, versions, System.currentTimeMillis())
      folder.mkdirs()
      target.deleteRecursively()
      Files.move(staging.toPath(), target.toPath(), StandardCopyOption.ATOMIC_MOVE)
    }
    val previous = currentName(folder)
    // Readers see the previous bundle until this rename completes.
    replaceAtomically(folder.resolve("current"), id)
    // A runtime may still map the previous bundle's files, so only older bundles are removed.
    for (old in folder.listFiles { file -> file.isDirectory }.orEmpty()) {
      if (old.name != id && old.name != previous) old.deleteRecursively()
    }
  }

  /**
   * Records that a stored bundle runs on this build, as when it ran after its source confirmed it is current. Writes
   * nothing when it already does.
   */
  fun markRunsOnThisBuild(bundle: StoredBundle) {
    if (runsOnThisBuild(bundle)) return
    writeManifest(bundle.directory, bundle.id, bundle.source, currentAppBuild, bundle.versions, bundle.createdAt)
  }

  /** Percent-encodes everything but letters and digits, so a source makes one directory name. */
  private fun sourceFolder(source: String): File =
    root.resolve(
      buildString {
        for (byte in source.toByteArray()) {
          val char = byte.toInt().toChar()
          if (char in 'a'..'z' || char in 'A'..'Z' || char in '0'..'9') append(char) else append("%%%02X".format(byte.toInt() and 0xFF))
        }
      },
    )

  private fun currentName(folder: File): String? = folder.resolve("current").takeIf { it.isFile }?.readText()

  private fun currentBundle(folder: File): StoredBundle? = currentName(folder)?.let { name -> bundle(folder.resolve(name)) }

  private fun bundle(directory: File): StoredBundle? {
    val manifest = directory.resolve("manifest.json").takeIf { it.isFile } ?: return null
    return runCatching {
      val json = JSONObject(manifest.readText())
      val versions = json.getJSONObject("versions")
      StoredBundle(
        json.getString("id"), json.getString("source"), json.getString("appBuild"),
        versions.keys().asSequence().associateWith { versions.getString(it) }, json.getLong("createdAt"), directory,
      )
    }.getOrNull()
  }

  private fun writeManifest(directory: File, id: String, source: String, appBuild: String, versions: Map<String, String>, createdAt: Long) {
    val manifest = JSONObject()
      .put("id", id)
      .put("source", source)
      .put("appBuild", appBuild)
      .put("versions", JSONObject(versions))
      .put("createdAt", createdAt)
    replaceAtomically(directory.resolve("manifest.json"), manifest.toString())
  }

  // Readers see the old contents until the rename completes.
  private fun replaceAtomically(file: File, contents: String) {
    val part = file.resolveSibling("${file.name}.part")
    part.writeText(contents)
    Files.move(part.toPath(), file.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
  }

  /** Hard links the file, which needs no copy, or copies it where links aren't allowed, as in Android app data. */
  private fun link(file: File, target: File) {
    try {
      Files.createLink(target.toPath(), file.toPath())
    } catch (error: Exception) {
      file.copyTo(target)
    }
  }
}
