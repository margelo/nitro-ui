package com.margelo.nitro.securestorage

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.system.Os
import java.io.FileOutputStream
import java.nio.file.Files
import java.nio.file.NoSuchFileException
import java.nio.file.Path
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Owns the application context for the process-local secure storage service. */
object SecureStorageAndroid {
  private const val provider = "AndroidKeyStore"
  private const val alias = "ReactNitro.SecureStorage"
  private const val transformation = "AES/GCM/NoPadding"
  private const val ivSize = 12
  private const val tagSize = 16
  private var application: Context? = null

  @Synchronized
  fun initialize(context: Context) {
    application = context.applicationContext
  }

  @Synchronized
  internal fun getString(key: String): String? {
    val path = credentialPath(key)
    val record = try {
      Files.readAllBytes(path)
    } catch (_: NoSuchFileException) {
      return null
    }
    require(record.size >= ivSize + tagSize) { "Invalid secure storage record." }
    val iv = record.copyOfRange(0, ivSize)
    val encrypted = record.copyOfRange(ivSize, record.size)
    val secret = encryptionKey(create = false)
    val parameters = GCMParameterSpec(tagSize * 8, iv)
    val cipher = Cipher.getInstance(transformation)
    cipher.init(Cipher.DECRYPT_MODE, secret, parameters)
    val keyBytes = key.toByteArray(Charsets.UTF_8)
    cipher.updateAAD(keyBytes)
    val plaintext = cipher.doFinal(encrypted)
    return String(plaintext, Charsets.UTF_8)
  }

  @Synchronized
  internal fun setString(key: String, value: String) {
    val path = credentialPath(key)
    val secret = encryptionKey(create = true)
    val cipher = Cipher.getInstance(transformation)
    cipher.init(Cipher.ENCRYPT_MODE, secret)
    val keyBytes = key.toByteArray(Charsets.UTF_8)
    cipher.updateAAD(keyBytes)
    val plaintext = value.toByteArray(Charsets.UTF_8)
    val encrypted = cipher.doFinal(plaintext)
    val iv = cipher.iv
    check(iv.size == ivSize) { "Unexpected AES/GCM initialization vector size." }

    Files.createDirectories(path.parent)
    val staging = stagingPath(path)
    val file = staging.toFile()
    try {
      val stream = FileOutputStream(file)
      stream.use { output ->
        output.write(iv)
        output.write(encrypted)
        output.fd.sync()
      }
      val source = staging.toString()
      val destination = path.toString()
      Os.rename(source, destination)
    } catch (error: Throwable) {
      try {
        Files.deleteIfExists(staging)
      } catch (cleanup: Exception) {
        error.addSuppressed(cleanup)
      }
      throw error
    }
  }

  @Synchronized
  internal fun remove(key: String) {
    val path = credentialPath(key)
    val staging = stagingPath(path)
    Files.deleteIfExists(staging)
    Files.deleteIfExists(path)
  }

  private fun stagingPath(path: Path): Path = path.resolveSibling("${path.fileName}.new")

  private fun credentialPath(key: String): Path {
    require(key.isNotEmpty()) { "Secure storage keys must be nonempty." }
    val context = checkNotNull(application) { "Call SecureStorageAndroid.initialize before using SecureStorage." }
    val directory = context.noBackupFilesDir.resolve(alias)
    val keyBytes = key.toByteArray(Charsets.UTF_8)
    val hasher = MessageDigest.getInstance("SHA-256")
    val digest = hasher.digest(keyBytes)
    val digits = "0123456789abcdef"
    val identifier = StringBuilder(digest.size * 2)
    for (byte in digest) {
      val value = byte.toInt() and 0xff
      identifier.append(digits[value ushr 4])
      identifier.append(digits[value and 0x0f])
    }
    val filename = identifier.toString()
    val file = directory.resolve(filename)
    return file.toPath()
  }

  private fun encryptionKey(create: Boolean): SecretKey {
    val store = KeyStore.getInstance(provider)
    store.load(null)
    val existing = store.getKey(alias, null)
    if (existing != null) {
      check(existing is SecretKey) { "Invalid secure storage key." }
      return existing
    }
    check(create) { "The secure storage key is missing." }
    val purposes = KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    val builder = KeyGenParameterSpec.Builder(alias, purposes)
    builder.setBlockModes(KeyProperties.BLOCK_MODE_GCM)
    builder.setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
    builder.setKeySize(256)
    val spec = builder.build()
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, provider)
    generator.init(spec)
    return generator.generateKey()
  }
}
