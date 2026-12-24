package com.margelo.nitroui.runtime

import android.content.Context
import java.io.File
import java.io.IOException
import java.util.UUID
import org.json.JSONArray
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
  /** The IDs of the bundle's modules, in the order they run. See [BundleStore.modulesFolder]. */
  val moduleIDs: List<String>,
  /** The total size of the bundle's modules, in bytes. */
  val size: Long,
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
 *
 * A bundle's modules are files named by their IDs, which every bundle of a source shares. A download puts the
 * modules no stored bundle has in [stagedModulesFolder].
 */
class BundleStore(val root: File, val currentAppBuild: String) {
  companion object {
    /** Identifies this build of the app. Installing another build changes it. */
    fun appBuild(context: Context): String =
      context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime.toString()
  }

  private val stagingFolders = root.resolve("Staging")
  private val modulesRoot = root.resolve("Modules")

  /** The source's current bundle, or `null` when it has none or its files are missing. */
  fun current(source: String): StoredBundle? = currentBundle(sourceFolder(source))

  /** Every source's current bundle, newest first. */
  fun all(): List<StoredBundle> =
    root.listFiles { file -> file.isDirectory && file != stagingFolders && file != modulesRoot }.orEmpty()
      .mapNotNull { folder -> currentBundle(folder) }
      .sortedByDescending { it.createdAt }

  /** Whether this build of the app can run the bundle. */
  fun runsOnThisBuild(bundle: StoredBundle): Boolean = bundle.appBuild == currentAppBuild

  /**
   * The folder of the source's stored modules, each named by its ID. A module's file is missing when no stored bundle
   * has it. Activating a bundle removes the other folders in its source's folder, so the modules are kept outside it.
   */
  fun modulesFolder(source: String): File = modulesRoot.resolve(sourceFolder(source).name)

  /** The folder in a staging folder for the modules a download adds. */
  fun stagedModulesFolder(staging: File): File = staging.resolve("Modules")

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
   * downloaded because an earlier bundle has them, which are linked into the new one. [moduleIDs] lists the
   * bundle's modules in the order they run.
   */
  fun install(
    staging: File, id: String, source: String, versions: Map<String, String>, reused: Map<String, File> = emptyMap(),
    moduleIDs: List<String>,
  ) {
    require(validID(id) && staging.parentFile == stagingFolders)
    storeStagedModules(staging, source)
    val folder = sourceFolder(source)
    val target = folder.resolve(id)
    val stored = bundle(target)
    if (stored != null) {
      // The same bundle is already stored, as after a download the manifest couldn't vouch for. It just ran on this
      // build.
      staging.deleteRecursively()
      markRunsOnThisBuild(stored)
    } else {
      for ((name, file) in reused) {
        require(validID(name))
        val destination = staging.resolve(name)
        file.copyTo(destination)
      }
      writeManifest(staging, id, source, currentAppBuild, versions, moduleIDs, size(moduleIDs, source), System.currentTimeMillis())
    }
    val incoming = if (stored == null) staging.path else null
    val activated = BundleFiles.activate(folder.path, id, incoming)
    if (!activated) throw IOException("Could not activate bundle $id.")
    removeUnusedModules(source)
  }

  /**
   * Records that a stored bundle runs on this build, as when it ran after its source confirmed it is current. Writes
   * nothing when it already does.
   */
  fun markRunsOnThisBuild(bundle: StoredBundle) {
    if (runsOnThisBuild(bundle)) return
    writeManifest(
      bundle.directory, bundle.id, bundle.source, currentAppBuild, bundle.versions, bundle.moduleIDs, bundle.size, bundle.createdAt,
    )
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
  /** Moves the modules a download added into the source's modules folder. */
  private fun storeStagedModules(staging: File, source: String) {
    val storedModules = modulesFolder(source)
    val stagedModules = stagedModulesFolder(staging)
    if (stagedModules.isDirectory == false) return
    if (storedModules.isDirectory == false && storedModules.mkdirs() == false) throw IOException("Could not create $storedModules.")
    for (module in stagedModules.listFiles().orEmpty()) {
      val stored = storedModules.resolve(module.name)
      // A module's ID is the hash of its code, so a module another download stored first is the same file.
      if (stored.isFile) continue
      if (BundleFiles.publish(module.path, stored.path) == false) throw IOException("Could not store $stored.")
    }
    stagedModules.deleteRecursively()
  }

  /** The total size of the stored modules, in bytes. The manifest keeps it, so showing a bundle doesn't read every module's size. */
  private fun size(moduleIDs: List<String>, source: String): Long {
    val storedModules = modulesFolder(source)
    return moduleIDs.sumOf { moduleID -> storedModules.resolve(moduleID).length() }
  }

  /**
   * Removes the source's modules that no stored bundle uses. Activation keeps only the current and the previous bundle, so
   * the modules they use are the ones to keep.
   */
  private fun removeUnusedModules(source: String) {
    val bundles = checkNotNull(sourceFolder(source).listFiles()).mapNotNull { directory -> bundle(directory) }
    val used = bundles.flatMap { it.moduleIDs }.toSet()
    for (module in modulesFolder(source).listFiles().orEmpty()) {
      if (module.name !in used) module.delete()
    }
  }

  private fun validID(id: String): Boolean =
    id.isNotEmpty() && id != "." && id != ".." && id != "current" && '/' !in id && '\u0000' !in id

  private fun currentName(folder: File): String? {
    val pointer = folder.resolve("current")
    if (!pointer.isFile) return null
    val name = pointer.readText()
    return name.takeIf(::validID)
  }

  private fun currentBundle(folder: File): StoredBundle? = currentName(folder)?.let { name -> bundle(folder.resolve(name)) }

  private fun bundle(directory: File): StoredBundle? {
    val manifest = directory.resolve("manifest.json").takeIf { it.isFile } ?: return null
    return runCatching {
      val json = JSONObject(manifest.readText())
      if (json.getString("id") != directory.name) return null
      val versions = json.getJSONObject("versions")
      val moduleIDs = json.getJSONArray("moduleIDs")
      StoredBundle(
        json.getString("id"), json.getString("source"), json.getString("appBuild"),
        versions.keys().asSequence().associateWith { versions.getString(it) }, List(moduleIDs.length()) { moduleIDs.getString(it) },
        json.getLong("size"), json.getLong("createdAt"), directory,
      )
    }.getOrNull()
  }

  private fun writeManifest(
    directory: File, id: String, source: String, appBuild: String, versions: Map<String, String>, moduleIDs: List<String>,
    size: Long, createdAt: Long,
  ) {
    val manifest = JSONObject()
      .put("id", id)
      .put("source", source)
      .put("appBuild", appBuild)
      .put("versions", JSONObject(versions))
      .put("moduleIDs", JSONArray(moduleIDs))
      .put("size", size)
      .put("createdAt", createdAt)
    val file = directory.resolve("manifest.json")
    val bytes = manifest.toString().toByteArray()
    val written = BundleFiles.write(file.path, bytes)
    if (!written) throw IOException("Could not write $file.")
  }
}

// Load only when saving after execution. Lookup and the first manifest request
// can still run before Hermes has loaded.
private object BundleFiles {
  init {
    RuntimeLibrary.load()
  }

  external fun write(file: String, contents: ByteArray): Boolean
  external fun activate(folder: String, id: String, staging: String?): Boolean
  external fun publish(staging: String, destination: String): Boolean
}
