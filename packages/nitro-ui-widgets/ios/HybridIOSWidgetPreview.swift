internal import Foundation
internal import NitroModules

/// Bridges JavaScript widget previews into the native fullscreen iOS preview sheet in Debug builds.
final class HybridIOSWidgetPreview: HybridIOSWidgetPreviewSpec {
  typealias RenderFunc = any Callback<(String, WidgetFamily, WidgetPreviewMode, WidgetColorScheme, Double, String, String), any Promise<IOSWidgetPreviewRenderResult>>
  typealias ActionFunc = any Callback<(String, String, Bool?), any Promise<String>>
  typealias CloseFunc = any Callback<(), Void>

  static func open(
    widgetsJson: String,
    render: RenderFunc,
    performAction: ActionFunc,
    onClose: CloseFunc
  ) throws {
    MainActor.assumeIsolated {
      #if DEBUG
      WidgetPreviewPresenter.shared.open(
        widgetsJson: widgetsJson,
        render: { kind, family, mode, colorScheme, entryIndex, configurationJson, environmentJson in
          let promise = try render.callSync(kind, family, mode, colorScheme, Double(entryIndex), configurationJson, environmentJson)
          return try await promise.await()
        },
        performAction: { kind, encodedAction, value in
          let promise = try performAction.callSync(kind, encodedAction, value)
          return try await promise.await()
        },
        onClose: {
          onClose.callAndForget(())
        }
      )
      #else
      let _ = (widgetsJson, render, performAction, onClose)
      #endif
    }
  }

  static func update(widgetsJson: String) throws {
    MainActor.assumeIsolated {
      #if DEBUG
      WidgetPreviewPresenter.shared.update(widgetsJson: widgetsJson)
      #else
      let _ = widgetsJson
      #endif
    }
  }

  static func close() throws {
    MainActor.assumeIsolated {
      #if DEBUG
      WidgetPreviewPresenter.shared.close()
      #endif
    }
  }

  static func isOpen() throws -> Bool {
    return MainActor.assumeIsolated {
      #if DEBUG
      return WidgetPreviewPresenter.shared.isOpen
      #else
      return false
      #endif
    }
  }
}
