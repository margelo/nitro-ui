import { flattenTree } from 'nitro-ui-swiftui'
import { decodeActionEvent, type WidgetActionEvent } from './actions'
import type { Widget } from './defineWidget'
import { AndroidWidgets } from './specs/AndroidWidgets.nitro'
import type { WidgetFamily, WidgetSize } from './specs/WidgetProvider.nitro'
import { configureURLScheme, configuredURLScheme } from './urls'

// Android widgets live in the app's process, so the app's runtime renders their timelines and
// native code draws the entry for the current time with Glance, even while the app isn't running.

/** Typical launcher sizes in dp for the families Android shows: 2x2, 4x2 and 4x4 cells. */
const androidSizes: Partial<Record<WidgetFamily, WidgetSize>> = {
  small: { width: 150, height: 150 },
  medium: { width: 320, height: 150 },
  large: { width: 320, height: 320 },
}

const registered = new Map<string, Widget>()
const actionListeners = new Set<(event: WidgetActionEvent) => void>()
const pendingActionEvents: WidgetActionEvent[] = []
const maxPendingActionEvents = 50
let listening = false

function listen(): void {
  if (listening) return
  listening = true
  AndroidWidgets.setOnUpdateRequest((kind) => {
    renderAndroidWidget(kind).catch((error: unknown) => console.error(`The ${kind} widget failed to render:`, error))
  })
  AndroidWidgets.setOnAction((json) => {
    performAndroidAction(json).catch((error: unknown) => console.error('A widget action failed:', error))
  })
}

async function performAndroidAction(json: string): Promise<void> {
  const event = decodeActionEvent(json)
  if (event === undefined) return
  const widget = registered.get(event.kind)
  if (widget !== undefined) {
    // The widget's own handler runs first, as in the iOS extension, then the widget redraws.
    await widget.perform(event.encodedAction, event.value)
    await renderAndroidWidget(event.kind)
  }
  if (actionListeners.size === 0) {
    pendingActionEvents.push(event)
    while (pendingActionEvents.length > maxPendingActionEvents) pendingActionEvents.shift()
    return
  }
  for (const listener of actionListeners) listener(event)
}

/** Serves Android widgets from the app's runtime. Call it once, when the app starts. */
export function registerAndroidWidgets(widgets: ReadonlyArray<Widget>, options: { scheme?: string } = {}): void {
  if (options.scheme !== undefined) {
    configureURLScheme(options.scheme)
  } else if (configuredURLScheme() === undefined) {
    configureURLScheme(AndroidWidgets.getURLScheme())
  }
  for (const widget of widgets) registered.set(widget.kind, widget)
  listen()
}

export function addAndroidActionListener(listener: (event: WidgetActionEvent) => void): () => void {
  actionListeners.add(listener)
  listen()
  if (pendingActionEvents.length > 0) {
    const queued = pendingActionEvents.splice(0, pendingActionEvents.length)
    for (const event of queued) listener(event)
  }
  return () => {
    actionListeners.delete(listener)
  }
}

/** Renders a kind's timeline for each size Android may show, and hands it to Glance. */
export async function renderAndroidWidget(kind: string): Promise<void> {
  const widget = registered.get(kind)
  if (widget === undefined) {
    if (__DEV__) console.warn(`No widget with the kind ${kind} is registered. Pass it to Widgets.register when the app starts.`)
    return
  }
  const families = []
  for (const family of widget.families) {
    const size = androidSizes[family]
    if (size === undefined) continue
    const context = { family: family, size: size, isPreview: false, configuration: {} }
    try {
      const described = await widget.describe(context)
      if (described.entries.length > 0) {
        families.push({
          family: family,
          width: size.width,
          height: size.height,
          reloadPolicy: described.reloadPolicy,
          reloadDate: described.reloadDate ?? null,
          entries: described.entries.map((entry) => ({ date: entry.date, url: entry.url ?? null, ...flattenTree(entry.element) })),
        })
        continue
      }
    } catch (error) {
      console.error(`The ${kind} widget failed to render for ${family}:`, error)
    }
    const placeholder = widget.describePlaceholder(context)
    families.push({
      family: family,
      width: size.width,
      height: size.height,
      reloadPolicy: 'after',
      reloadDate: Date.now() + 15 * 60_000,
      entries: [{ date: Date.now(), url: null, ...flattenTree(placeholder) }],
    })
  }
  if (families.length === 0 && __DEV__) console.warn(`The ${kind} widget has no family Android shows. Add small, medium or large.`)
  const gradientDirection = widget.backgroundGradient?.direction ?? 'vertical'
  let startPoint = 'top'
  let endPoint = 'bottom'
  if (gradientDirection === 'horizontal') {
    startPoint = 'leading'
    endPoint = 'trailing'
  } else if (gradientDirection === 'diagonal') {
    startPoint = 'topLeading'
    endPoint = 'bottomTrailing'
  }
  const backgroundGradient = widget.backgroundGradient === undefined
    ? null
    : {
        kind: widget.backgroundGradient.kind ?? 'linear',
        colors: [...widget.backgroundGradient.colors],
        stops: widget.backgroundGradient.stops !== undefined ? [...widget.backgroundGradient.stops] : undefined,
        startPoint: startPoint,
        endPoint: endPoint,
      }
  AndroidWidgets.setTimelines(
    kind,
    JSON.stringify({
      background: widget.background ?? null,
      backgroundGradient: backgroundGradient,
      contentMarginsDisabled: widget.contentMarginsDisabled === true,
      families: families,
    })
  )
}

export async function renderAllAndroidWidgets(): Promise<void> {
  await Promise.all(Array.from(registered.keys(), (kind) => renderAndroidWidget(kind)))
}

/** Maps a placed widget's size to the family whose layout it shows. */
export function androidFamily(width: number, height: number): WidgetFamily {
  if (width >= 250 && height >= 250) return 'large'
  if (width >= 250) return 'medium'
  return 'small'
}
