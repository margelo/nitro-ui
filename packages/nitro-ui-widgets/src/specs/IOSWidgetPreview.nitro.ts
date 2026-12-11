import { iOS, type HybridObject } from 'nitro-core'
import type { SwiftUITree } from 'nitro-ui-swiftui'
import type { WidgetColorScheme, WidgetFamily } from './WidgetProvider.nitro'

export * from '#nitro/IOSWidgetPreview'

export type WidgetPreviewMode = 'timeline' | 'placeholder'

/** Result of rendering one widget family for the fullscreen iOS dev preview sheet. */
export interface IOSWidgetPreviewRenderResult {
  tree?: SwiftUITree
  redacted: boolean
  url?: string
  /** Entry timestamp in milliseconds since Unix epoch. */
  date?: number
  entryCount: number
  relevanceScore?: number
  error?: string
}

/** Hosts the fullscreen interactive iOS widget preview sheet opened from the dev menu or CLI. */
@iOS({ language: 'swift', implementation: { className: 'HybridIOSWidgetPreview' } })
export declare class IOSWidgetPreview extends HybridObject {
  /**
   * Opens the fullscreen widget preview sheet (or updates it when already open).
   * `widgetsJson` is a JSON array describing all widgets discovered in the app's `widgets/` folder.
   */
  static open(
    widgetsJson: string,
    render: (
      kind: string,
      family: WidgetFamily,
      mode: WidgetPreviewMode,
      colorScheme: WidgetColorScheme,
      entryIndex: number,
      configurationJson: string,
      environmentJson: string,
    ) => Promise<IOSWidgetPreviewRenderResult>,
    performAction: (kind: string, encodedAction: string, value: boolean | undefined) => Promise<string>,
    onClose: () => void,
  ): void
  /** Updates the widget catalog and triggers a live refresh when the sheet is open. */
  static update(widgetsJson: string): void
  /** Closes the sheet if visible. */
  static close(): void
  /** Whether the sheet is currently visible. */
  static isOpen(): boolean
}
