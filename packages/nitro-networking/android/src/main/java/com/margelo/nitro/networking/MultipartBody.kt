package com.margelo.nitro.networking

import android.content.ContentResolver
import android.net.Uri
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.util.UUID

internal class MultipartBody(form: Array<FormDataPart>) {
  private val parts = form.map(::Part)

  private class Part(part: FormDataPart) {
    val name = part.name
    val value = part.value
    val uri = part.fileUri
    val fileName = part.fileName
    val mimeType = part.mimeType
    // Capture JS-owned bytes before the request moves to an IO worker.
    val bytes = part.bytes?.toByteArray()
  }

  fun encode(resolver: ContentResolver, readRemote: (String) -> ByteArray): Pair<ByteArray, String> {
    val token = UUID.randomUUID()
    val boundary = "NitroFetch-$token"
    val bytes = if (parts.all { it.value != null || it.bytes != null }) {
      encodeInMemory(boundary)
    } else {
      encodeWithFiles(boundary, resolver, readRemote)
    }
    return Pair(bytes, "multipart/form-data; boundary=$boundary")
  }

  private fun Part.header(boundary: String): ByteArray {
    val disposition = "--$boundary\r\nContent-Disposition: form-data; name=\"$name\""
    if (value != null) return "$disposition\r\n\r\n".toByteArray()
    val filename = fileName ?: "file"
    val type = mimeType ?: "application/octet-stream"
    return "$disposition; filename=\"$filename\"\r\nContent-Type: $type\r\n\r\n".toByteArray()
  }

  // The byte arrays already belong to this request. A growable stream would copy a
  // large file again when adding its trailing CRLF and once more in toByteArray().
  private fun encodeInMemory(boundary: String): ByteArray {
    val chunks = ArrayList<ByteArray>(parts.size * 3 + 1)
    val lineEnd = byteArrayOf(13, 10)
    for (part in parts) {
      chunks.add(part.header(boundary))
      chunks.add(part.value?.toByteArray() ?: checkNotNull(part.bytes))
      chunks.add(lineEnd)
    }
    chunks.add("--$boundary--\r\n".toByteArray())
    val size = chunks.sumOf { it.size.toLong() }
    if (size > Int.MAX_VALUE - 8L) throw IOException("Multipart body too large")
    val output = ByteArray(size.toInt())
    var offset = 0
    for (chunk in chunks) {
      chunk.copyInto(output, offset)
      offset += chunk.size
    }
    return output
  }

  private fun encodeWithFiles(boundary: String, resolver: ContentResolver, readRemote: (String) -> ByteArray): ByteArray {
    val output = ByteArrayOutputStream()
    for (part in parts) {
      output.write(part.header(boundary))
      when {
        part.value != null -> output.write(part.value.toByteArray())
        part.bytes != null -> output.write(part.bytes)
        else -> {
          val uri = requireNotNull(part.uri) { "A multipart file needs bytes or a URI." }
          copyFile(uri, resolver, readRemote, output)
        }
      }
      output.write(13)
      output.write(10)
    }
    output.write("--$boundary--\r\n".toByteArray())
    return output.toByteArray()
  }

  private fun copyFile(uri: String, resolver: ContentResolver, readRemote: (String) -> ByteArray, output: ByteArrayOutputStream) {
    if (uri.startsWith("https://", ignoreCase = true) || uri.startsWith("http://", ignoreCase = true)) {
      val bytes = readRemote(uri)
      output.write(bytes)
    } else {
      val fileUri = if (uri.startsWith('/')) {
        val file = File(uri)
        Uri.fromFile(file)
      } else {
        Uri.parse(uri)
      }
      val stream = resolver.openInputStream(fileUri) ?: throw IOException("Could not open form file: $uri")
      stream.use { it.copyTo(output) }
    }
  }
}
