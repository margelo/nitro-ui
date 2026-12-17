package com.margelo.nitro.widgets

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.callAndForget
import com.margelo.nitro.core.callSync

/** Bridges JavaScript widget previews into the fullscreen interactive Android preview sheet. */
class HybridAndroidWidgetPreview : HybridAndroidWidgetPreviewSpec() {
  companion object : HybridAndroidWidgetPreviewSpec.Companion {
    override fun open(
      widgetsJson: String,
      render: Callback<(kind: String, family: String, mode: String, colorScheme: String, entryIndex: Double, configurationJson: String, environmentJson: String) -> Promise<AndroidWidgetPreviewRenderResult>>,
      performAction: Callback<(kind: String, encodedAction: String, value: Boolean?) -> Promise<String>>,
      onClose: Callback<() -> Unit>,
    ) {
      AndroidWidgetPreviewSheet.open(
        widgetsJson = widgetsJson,
        render = { kind, family, mode, colorScheme, entryIndex, configurationJson, environmentJson ->
          render.callSync(kind, family, mode, colorScheme, entryIndex.toDouble(), configurationJson, environmentJson)
        },
        performAction = { kind, encodedAction, value ->
          performAction.callSync(kind, encodedAction, value)
        },
        onClose = { onClose.callAndForget() },
      )
    }

    override fun update(widgetsJson: String) {
      AndroidWidgetPreviewSheet.update(widgetsJson)
    }

    override fun close() {
      AndroidWidgetPreviewSheet.close()
    }

    override fun isOpen(): Boolean = AndroidWidgetPreviewSheet.isOpen
  }
}
