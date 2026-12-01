package com.margelo.nitro.dev

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

internal object ErrorEditor {
  fun open(location: String) {
    val serverURL = ErrorSheet.serverURL ?: return
    ErrorSheet.requests.execute {
      val result = runCatching {
        val connection = URL("$serverURL/open-in-editor").openConnection() as HttpURLConnection
        try {
          connection.requestMethod = "POST"
          connection.doOutput = true
          connection.setRequestProperty("Content-Type", "application/json")
          val body = JSONObject().put("location", location).toString()
          connection.outputStream.use { it.write(body.toByteArray()) }
          val status = connection.responseCode
          if (status != HttpURLConnection.HTTP_NO_CONTENT) throw IOException("The dev server returned HTTP $status.")
        } finally {
          connection.disconnect()
        }
      }
      val error = result.exceptionOrNull() ?: return@execute
      ErrorSheet.main.post { ErrorSheet.show("Could not open the editor: ${error.message}", "Error") }
    }
  }
}
