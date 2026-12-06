package com.margelo.nitro.core

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Process
import java.util.concurrent.Executors

class HybridClipboard : HybridClipboardSpec() {
  companion object : HybridClipboardSpec.Companion {
    private lateinit var context: Context
    private lateinit var clipboard: ClipboardManager

    // Each clipboard call is a Binder call to the system clipboard service, and JavaScript runs on the main thread.
    // Every call runs on this thread instead, in call order, so a read sees an earlier write. Binder calls from a
    // default-priority thread take longer, so it runs at foreground priority.
    private val thread =
      Executors.newSingleThreadExecutor { run ->
        Thread({
          Process.setThreadPriority(Process.THREAD_PRIORITY_FOREGROUND)
          run.run()
        }, "NitroClipboard")
      }

    internal fun initialize(context: Context) {
      this.context = context.applicationContext
      clipboard = this.context.getSystemService(ClipboardManager::class.java)
    }

    override fun getString(): Promise<String?> = Promise.parallel(thread) {
      // Android returns no clip while the app is in the background.
      val clip = clipboard.primaryClip
      if (clip == null || clip.itemCount == 0 || !clip.description.hasMimeType("text/*")) {
        null
      } else {
        // Reads plain text from styled text and links, too. This can read a content URI, so it stays off the main thread.
        clip.getItemAt(0).coerceToText(context).toString()
      }
    }

    override fun setString(text: String): Promise<Unit> {
      // Rejects when Binder refuses the clip, such as text over about 1 MB.
      return Promise.parallel(thread) {
        clipboard.setPrimaryClip(ClipData.newPlainText(null, text))
      }
    }

    override fun hasString(): Promise<Boolean> = Promise.parallel(thread) {
      // Reading only the description doesn't show Android's notice that the app read the clipboard.
      clipboard.primaryClipDescription?.hasMimeType("text/*") == true
    }
  }
}
