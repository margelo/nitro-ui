import { SwiftUITree } from 'nitro-ui-swiftui'
import { Widgets, type WidgetContext, type WidgetEntryRelevance, type WidgetTimeline, type WidgetTimelineEntry } from './specs/WidgetProvider.nitro'

interface SavedEntry {
  date: number
  url?: string
  relevance?: WidgetEntryRelevance
  nodes: SwiftUITree['nodes']
  root: number
}

interface SavedTimeline {
  configuration: string
  entries: SavedEntry[]
}

// Copies of a widget with different settings share a file. This limits what the extension reads into its small memory budget.
const maxConfigurations = 4

// JSON has no Infinity, which these frame fields use to fill the available space.
const infiniteKeys = new Set(['maxWidth', 'maxHeight'])

function isRelevance(value: unknown): value is WidgetEntryRelevance {
  if (typeof value !== 'object' || value === null) return false
  if ('duration' in value && typeof value.duration !== 'number') return false
  return 'score' in value && typeof value.score === 'number'
}

function isSavedEntry(value: unknown): value is SavedEntry {
  if (typeof value !== 'object' || value === null) return false
  // The SwiftUITree constructor checks each node, so this only checks what surrounds them.
  if (!('date' in value) || typeof value.date !== 'number') return false
  if ('url' in value && typeof value.url !== 'string') return false
  if ('relevance' in value && !isRelevance(value.relevance)) return false
  if (!('nodes' in value) || !Array.isArray(value.nodes)) return false
  return 'root' in value && typeof value.root === 'number'
}

function isSavedTimeline(value: unknown): value is SavedTimeline {
  if (typeof value !== 'object' || value === null) return false
  if (!('configuration' in value) || typeof value.configuration !== 'string') return false
  return 'entries' in value && Array.isArray(value.entries) && value.entries.every(isSavedEntry)
}

// Swift dictionaries have no stable order, so sort the settings.
function configurationKey(context: WidgetContext): string {
  const settings = Object.entries(context.configuration).sort(([a], [b]) => (a < b ? -1 : 1))
  return JSON.stringify(settings)
}

function readTimelines(kind: string, context: WidgetContext): SavedTimeline[] {
  const json = Widgets.getSavedTimeline(kind, context.family)
  if (json === undefined) return []
  const timelines: unknown = JSON.parse(json, (key, value: unknown) => (infiniteKeys.has(key) && value === 'Infinity' ? Infinity : value))
  if (!Array.isArray(timelines) || !timelines.every(isSavedTimeline)) throw new Error(`The saved ${kind} timeline is not valid.`)
  return timelines
}

// A file that can't be read must not stop the next good timeline from replacing it.
function otherTimelines(kind: string, context: WidgetContext, configuration: string): SavedTimeline[] {
  try {
    return readTimelines(kind, context).filter((timeline) => timeline.configuration !== configuration)
  } catch {
    return []
  }
}

/** Keeps a timeline on disk, because iOS can end the extension's process before the next refresh. */
export function saveTimeline(kind: string, context: WidgetContext, timeline: WidgetTimeline): void {
  if (context.isPreview || timeline.entries.length === 0) return
  try {
    const entries: SavedEntry[] = timeline.entries.map((entry) => ({ date: entry.date, url: entry.url, relevance: entry.relevance, nodes: entry.view.nodes, root: entry.view.root }))
    const configuration = configurationKey(context)
    const timelines = [{ configuration: configuration, entries: entries }, ...otherTimelines(kind, context, configuration)].slice(0, maxConfigurations)
    const json = JSON.stringify(timelines, (key, value: unknown) => (infiniteKeys.has(key) && value === Infinity ? 'Infinity' : value))
    Widgets.saveTimeline(kind, context.family, json)
  } catch (error) {
    // The widget still shows this timeline. Only the fallback for a later failure is missing.
    console.error(`Could not save the ${kind} timeline:`, error)
  }
}

/** The entries of the last timeline that `saveTimeline` kept for this configuration, or none. */
export function savedEntries(kind: string, context: WidgetContext): WidgetTimelineEntry[] {
  const configuration = configurationKey(context)
  const saved = readTimelines(kind, context).find((timeline) => timeline.configuration === configuration)
  if (saved === undefined) return []
  return saved.entries.map((entry) => ({ date: entry.date, view: new SwiftUITree(entry.nodes, entry.root), url: entry.url, relevance: entry.relevance }))
}
