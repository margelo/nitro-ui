import type { Plugin } from 'rolldown'

/** Widget and Live Activity files, which describe SwiftUI views rather than React components. */
export const widgetSourcePattern = /\.(?:widget|activity)\.tsx$/

/**
 * Lets the app import widget files, for example to preview them: their JSX compiles with the widgets
 * runtime. The pragma goes on the first line, so source maps keep their lines.
 */
export function widgetSources(): Plugin {
  return {
    name: 'nitro-ui-widget-sources',
    transform: {
      filter: { id: widgetSourcePattern },
      handler(code) {
        if (code.includes('@jsxImportSource')) return
        return { code: `/** @jsxImportSource nitro-ui-widgets */ ${code}` }
      },
    },
  }
}
