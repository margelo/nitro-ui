package com.margelo.nitro.dev

import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import org.json.JSONObject

internal const val LOG_TAG = "ReactNitroDev"

/** The downloaded dev client, with either the app bundle or the reason it failed to build. */
sealed interface DevBundleLoad {
  val serverURL: String
  val client: File

  class Ready(override val serverURL: String, override val client: File, val app: File) : DevBundleLoad

  class BuildError(override val serverURL: String, override val client: File, val title: String, val message: String) :
    DevBundleLoad
}

/** Owns the selected Debug server across reloads, and downloads its scripts. */
object DevSession {
  // Android has no server list yet. `adb reverse tcp:8081 tcp:8081` forwards this to the Mac.
  private const val DEFAULT_SERVER_URL = "http://localhost:8081"

  val downloads = Executors.newSingleThreadExecutor()
  internal var pendingServer: String? = null
  internal var serverURL: String? = null
  internal var appLoaded = false

  /** Picks the server for the next load. Call it on the main thread. */
  fun nextServer(): String {
    val server = pendingServer ?: serverURL ?: DEFAULT_SERVER_URL
    pendingServer = null
    return server
  }

  /** Downloads both scripts into [directory]. Call it on [downloads]. */
  fun download(serverURL: String, directory: File): DevBundleLoad {
    directory.mkdirs()
    val client = directory.resolve("client.js")
    val clientStatus = download(URL("$serverURL/client.js"), client, timeout = 8_000)
    if (clientStatus != HttpURLConnection.HTTP_OK) throw IOException("$serverURL/client.js returned HTTP $clientStatus")
    val app = directory.resolve("app.js")
    val appStatus = download(URL("$serverURL/app.js"), app, timeout = 60_000)
    // The dev server answers a failed build with HTTP 500 and a JSON description.
    if (appStatus == HttpURLConnection.HTTP_INTERNAL_ERROR) {
      val error = JSONObject(app.readText())
      return DevBundleLoad.BuildError(serverURL, client, error.getString("title"), error.getString("message"))
    }
    if (appStatus != HttpURLConnection.HTTP_OK) throw IOException("$serverURL/app.js returned HTTP $appStatus")
    return DevBundleLoad.Ready(serverURL, client, app)
  }

  /** Call it before running the dev client, which reads the selected server. */
  fun prepare(serverURL: String) {
    this.serverURL = serverURL
    appLoaded = false
  }

  fun markAppLoaded() {
    appLoaded = true
  }

  private fun download(url: URL, file: File, timeout: Int): Int {
    val connection = url.openConnection() as HttpURLConnection
    connection.connectTimeout = timeout
    connection.readTimeout = timeout
    try {
      val status = connection.responseCode
      val body = if (status < 400) connection.inputStream else connection.errorStream
      body.use { input -> file.outputStream().use { output -> input.copyTo(output) } }
      return status
    } finally {
      connection.disconnect()
    }
  }
}
