package com.margelo.nitro.federation

import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest
import java.util.concurrent.Executors

/** Keeps each remote's latest bundle in `noBackupFilesDir`: one directory per remote, one file per entry URL. */
class HybridRemoteCache : HybridRemoteCacheSpec() {
  override fun read(name: String, entry: String): Promise<ArrayBuffer?> {
    val file = file(name, entry)

    return Promise.parallel(executor) {
      if (!file.isFile) {
        null
      } else {
        ArrayBuffer.copy(file.readBytes())
      }
    }
  }

  override fun write(name: String, entry: String, bundle: ArrayBuffer): Promise<Unit> {
    val file = file(name, entry)

    // JavaScript owns the buffer, so copy its bytes before leaving the JS thread.
    val buffer = bundle.getBuffer(false)
    val bytes = ByteArray(buffer.remaining())
    buffer.get(bytes)

    return Promise.parallel(executor) {
      val remote = File(RemoteCacheDirectory.root(), key(name))
      remote.mkdirs()

      val temporary = File(remote, "${file.name}.tmp")
      temporary.writeBytes(bytes)
      Files.move(temporary.toPath(), file.toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE)

      // A remote keeps one bundle: the one from its current entry URL.
      val others = remote.listFiles { other -> other.name != file.name }.orEmpty()
      for (other in others) {
        other.delete()
      }
    }
  }

  override fun remove(name: String): Promise<Unit> {
    val remote = File(RemoteCacheDirectory.root(), key(name))

    return Promise.parallel(executor) {
      remote.deleteRecursively()
    }
  }

  override fun clear(): Promise<Unit> {
    val root = RemoteCacheDirectory.root()

    return Promise.parallel(executor) {
      root.deleteRecursively()
    }
  }

  private fun file(name: String, entry: String): File {
    val remote = File(RemoteCacheDirectory.root(), key(name))

    return File(remote, key(entry))
  }

  companion object : HybridRemoteCacheSpec.Companion {
    /** Runs reads and writes one at a time, so a read never sees a bundle while another write replaces it. */
    private val executor = Executors.newSingleThreadExecutor()

    override fun constructor() = HybridRemoteCache()

    /** Names a file after a remote name or URL, which can hold characters that file names can't. */
    private fun key(value: String): String {
      val digest = MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8))

      return digest.joinToString("") { byte -> "%02x".format(byte) }
    }
  }
}
