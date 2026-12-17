import { Android, type HybridObject } from 'nitro-core'

export * from '#nitro/AndroidWidgetPreview'

/** Result of rendering one widget family for the fullscreen Android dev preview sheet. */
export interface AndroidWidgetPreviewRenderResult {
  treeJson?: string
  redacted: boolean
  url?: string
  /** Entry timestamp in milliseconds since Unix epoch. */
  date?: number
  entryCount: number
  relevanceScore?: number
  error?: string
}

/** Hosts the fullscreen interactive Android widget preview sheet opened from the dev menu or CLI. */
@Android({ language: 'kotlin', implementation: { className: 'HybridAndroidWidgetPreview' } })
export declare class AndroidWidgetPreview extends HybridObject {
  /**
   * Opens the fullscreen widget preview sheet (or updates it when already open).
   * `widgetsJson` is a JSON array describing all widgets discovered in the app's `widgets/` folder.
   */
  static open(
    widgetsJson: string,
    render: (
      kind: string,
      family: string,
      mode: string,
      colorScheme: string,
      entryIndex: number,
      configurationJson: string,
      environmentJson: string,
    ) => Promise<AndroidWidgetPreviewRenderResult>,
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
