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
    val output = ByteArrayOutputStream()
    for (part in parts) {
      val disposition = "--$boundary\r\nContent-Disposition: form-data; name=\"${part.name}\""
      if (part.value != null) {
        output.writeText("$disposition\r\n\r\n")
        output.writeText(part.value)
      } else {
        val name = part.fileName ?: "file"
        val type = part.mimeType ?: "application/octet-stream"
        output.writeText("$disposition; filename=\"$name\"\r\nContent-Type: $type\r\n\r\n")
        if (part.bytes != null) {
          output.write(part.bytes)
        } else {
          val uri = requireNotNull(part.uri) { "A multipart file needs bytes or a URI." }
          copyFile(uri, resolver, readRemote, output)
        }
      }
      output.write(13)
      output.write(10)
    }
    output.writeText("--$boundary--\r\n")
    val bytes = output.toByteArray()
    return Pair(bytes, "multipart/form-data; boundary=$boundary")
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

private fun ByteArrayOutputStream.writeText(value: String) {
  val bytes = value.toByteArray(Charsets.UTF_8)
  write(bytes)
}
