import { useEffect, useRef, useState } from 'react'
import { Platform } from 'nitro-ui-core'
import { registerView, viewPropsSetters, type SharedViewProps } from 'nitro-ui-renderer'
import type { SwiftUITree } from 'nitro-ui-swiftui'
import { configureURLScheme, configuredURLScheme, type Widget, type WidgetFamily, type WidgetSize } from 'nitro-ui-widgets'
import { NativeWidgetPreview } from './specs/NativeWidgetPreview.nitro'

interface NativeWidgetPreviewProps extends SharedViewProps {
  tree?: SwiftUITree
  widgetBackground?: string
  redacted?: boolean
  continuousCornerRadius?: number
  contentPadding?: number
}

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    NativeWidgetPreview: { view: NativeWidgetPreview; props: NativeWidgetPreviewProps }
  }
}

const NativeWidgetPreviewHost = registerView('NativeWidgetPreview', () => new NativeWidgetPreview(), {
  ...viewPropsSetters,
  tree: (view, tree) => { view.tree = tree },
  widgetBackground: (view, color) => { view.widgetBackground = color },
  redacted: (view, redacted) => { view.redacted = redacted ?? false },
  continuousCornerRadius: (view, radius) => { view.continuousCornerRadius = radius ?? 0 },
  contentPadding: (view, padding) => { view.contentPadding = padding ?? 16 },
})

/** Widget sizes on a 6.1 inch iPhone, in points. WidgetKit picks the sizes per device. */
export const widgetSizes: Record<WidgetFamily, WidgetSize> = {
  small: { width: 158, height: 158 },
  medium: { width: 338, height: 158 },
  large: { width: 338, height: 354 },
  extraLarge: { width: 715, height: 354 },
  accessoryCircular: { width: 72, height: 72 },
  accessoryRectangular: { width: 160, height: 72 },
  accessoryInline: { width: 234, height: 26 },
}

const cornerRadii: Record<WidgetFamily, number> = {
  small: 22,
  medium: 22,
  large: 22,
  extraLarge: 22,
  accessoryCircular: 36,
  accessoryRectangular: 12,
  accessoryInline: 0,
}

const contentPaddings: Record<WidgetFamily, number> = {
  small: 16,
  medium: 16,
  large: 16,
  extraLarge: 16,
  accessoryCircular: 4,
  accessoryRectangular: 4,
  accessoryInline: 0,
}

export interface WidgetPreviewProps extends Omit<SharedViewProps, 'children'> {
  /** A widget's default export, imported from its `*.widget.tsx` file. */
  widget: Widget
  /** Defaults to the widget's first family. */
  family?: WidgetFamily
  /** Edit Widget values, by parameter name, as strings. Unset parameters use their defaults. */
  configuration?: Readonly<Record<string, string>>
  /**
   * `timeline` runs the timeline and draws its first entry, as the widget gallery does. `placeholder`
   * draws the placeholder redacted, as the home screen does while the widget loads.
   */
  mode?: 'timeline' | 'placeholder'
  /** URL scheme used to resolve relative widget links during preview. Defaults to `'widget-preview'` if unset. */
  scheme?: string
  /** Called when the timeline throws. The preview then shows the placeholder. */
  onError?: (error: unknown) => void
}

/**
 * Draws a widget inside the app, with the same SwiftUI views WidgetKit shows, at its home screen size.
 * Use it for galleries, onboarding, or to iterate on a widget without adding it to the home screen.
 * Buttons and toggles draw their labels, since their actions run in the widget extension.
 */
export function WidgetPreview(props: WidgetPreviewProps) {
  const { widget, family: familyProp, configuration, mode = 'timeline', scheme, onError, layout, ...rest } = props
  const family = familyProp ?? widget.families[0] ?? 'small'
  const size = widgetSizes[family]
  const [tree, setTree] = useState<{ view: SwiftUITree; redacted: boolean } | undefined>(undefined)
  const configurationKey = JSON.stringify(configuration ?? {})
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError

  useEffect(() => {
    if (Platform.OS !== 'ios') return
    if (scheme !== undefined) {
      configureURLScheme(scheme)
    } else if (configuredURLScheme() === undefined) {
      configureURLScheme('widget-preview')
    }
    let current = true
    const context = { family: family, size: size, isPreview: true, configuration: { ...configuration } }
    const placeholder = () => ({ view: widget.placeholder(context), redacted: true })
    if (mode === 'placeholder') {
      setTree(placeholder())
      return
    }
    widget
      .timeline(context)
      .then((timeline) => {
        const first = timeline.entries[0]
        if (current) setTree(first === undefined ? placeholder() : { view: first.view, redacted: false })
      })
      .catch((error: unknown) => {
        onErrorRef.current?.(error)
        if (current) setTree(placeholder())
      })
    return () => {
      current = false
    }
    // configurationKey stands in for configuration, which callers often create inline.
  }, [widget, family, mode, scheme, configurationKey])

  if (Platform.OS !== 'ios') return null
  return (
    <NativeWidgetPreviewHost
      {...rest}
      tree={tree?.view}
      redacted={tree?.redacted ?? true}
      widgetBackground={widget.background}
      continuousCornerRadius={cornerRadii[family]}
      contentPadding={contentPaddings[family]}
      layout={{ width: size.width, height: size.height, ...layout }}
    />
  )
}
