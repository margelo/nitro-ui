import { afterEach, beforeEach, describe, expect, it } from 'nitro-ui-harness'
import { Linking } from 'nitro-links'
import { MMKV } from 'nitro-mmkv'
import { Platform } from 'nitro-ui-core'
import {
  configureURLScheme,
  configuredURLScheme,
  LiveActivities,
  Widgets,
  type WidgetContext,
  type WidgetFamily,
  type WidgetSize,
} from 'nitro-ui-widgets'
import { BASE, rejectionOf } from './testServer'
import configurableWidget from '../widgets/Configurable.widget'
import focusActivity from '../widgets/Focus.activity'
import interactiveWidget from '../widgets/Interactive.widget'
import networkWidget from '../widgets/Network.widget'
import pulseControl from '../widgets/Pulse.control'
import quietModeControl from '../widgets/QuietMode.control'
import { exampleWidgets } from '../widgets/registry'
import {
  defaultNetworkURL,
  dynamicProjectOptionSets,
  readInteractiveState,
  readMMKVCounter,
  workspaceEntityOptions,
  writeMMKVCounter,
  writeNetworkConfig,
} from '../widgets/state'

const familySizes: Record<WidgetFamily, WidgetSize> = {
  small: { width: 158, height: 158 },
  medium: { width: 338, height: 158 },
  large: { width: 338, height: 354 },
  extraLarge: { width: 715, height: 354 },
  accessoryCircular: { width: 72, height: 72 },
  accessoryRectangular: { width: 160, height: 72 },
  accessoryInline: { width: 234, height: 26 },
}

function makeContext(family: WidgetFamily, configuration: Record<string, string> = {}): WidgetContext {
  return {
    family: family,
    size: familySizes[family],
    isPreview: true,
    configuration: configuration,
  }
}

describe('Widgets Runtime & Features', () => {
  beforeEach(() => {
    configureURLScheme('nitrouiexample')
    Widgets.removeData('example-harness-test')
    Widgets.removeData('example-interactive')
    Widgets.removeData('example-network')
    Widgets.removeData('example-pulse')
    Widgets.removeData('example-quiet-mode')
    writeMMKVCounter(0)
  })

  afterEach(() => {
    Widgets.removeData('example-harness-test')
    Widgets.removeData('example-interactive')
    Widgets.removeData('example-network')
    Widgets.removeData('example-pulse')
    Widgets.removeData('example-quiet-mode')
    Widgets.removeImage('example-harness-avatar')
    writeMMKVCounter(0)
  })

  describe('Shared Data & Storage', () => {
    it('stores, reads, and removes JSON widget data', () => {
      const payload = { title: 'Standup', count: 42, active: true, tags: ['ios', 'android'], emoji: '🚀' }
      Widgets.setData('example-harness-test', payload)

      expect(Widgets.getData('example-harness-test')).toEqual(payload)

      Widgets.removeData('example-harness-test')
      expect(Widgets.getData('example-harness-test')).toBeUndefined()
    })

    it('rejects non-JSON-serializable widget data', () => {
      expect(() => Widgets.setData('example-harness-test', undefined)).toThrow()
    })

    it('reports appGroup per platform and shares MMKV storage', () => {
      if (Platform.OS === 'android') {
        expect(Widgets.appGroup).toBeUndefined()
      } else if (Platform.OS === 'ios') {
        expect(Widgets.appGroup).toBe('group.com.margelo.nitroui.example')
      }

      const store = new MMKV({ id: 'example-widgets-harness', appGroup: Widgets.appGroup })
      store.clearAll()
      store.set('sharedKey', 'widget-value')
      expect(store.getString('sharedKey')).toBe('widget-value')
      store.clearAll()
    })
  })

  describe('Image Preloading', () => {
    it('downloads and removes a valid image', async () => {
      await Widgets.preloadImages([{ key: 'example-harness-avatar', url: `${BASE}/image/png` }])
      expect(() => Widgets.removeImage('example-harness-avatar')).not.toThrow()
    })

    it('rejects images larger than maxBytes', async () => {
      const error = await rejectionOf(
        Widgets.preloadImages([{ key: 'example-harness-avatar', url: `${BASE}/bytes/4096` }], { maxBytes: 128 }),
      )
      expect(error).toBeInstanceOf(Error)
    })

    it('rejects non-http(s) URLs and unsafe keys', async () => {
      const badScheme = await rejectionOf(
        Widgets.preloadImages([{ key: 'example-harness-avatar', url: 'file:///etc/hosts' }]),
      )
      expect(badScheme).toBeInstanceOf(Error)

      const traversalKey = await rejectionOf(
        Widgets.preloadImages([{ key: '../escape', url: `${BASE}/image/png` }]),
      )
      expect(traversalKey).toBeInstanceOf(Error)

      const dotKey = await rejectionOf(
        Widgets.preloadImages([{ key: '.', url: `${BASE}/image/png` }]),
      )
      expect(dotKey).toBeInstanceOf(Error)
    })
  })

  describe('All Example Widgets & Families', () => {
    it('renders placeholders and timelines for every widget and family', async () => {
      expect(configuredURLScheme()).toBe('nitrouiexample')
      writeNetworkConfig(`${BASE}/get`)

      for (const widget of exampleWidgets) {
        expect(widget.families.length).toBeGreaterThan(0)
        for (const family of widget.families) {
          const context = makeContext(family)
          const placeholderTree = widget.placeholder(context)
          expect(placeholderTree.nodes.length).toBeGreaterThan(0)

          const describedPlaceholder = widget.describePlaceholder(context)
          expect(describedPlaceholder).toBeDefined()
          const describedTimeline = await widget.describe(context)
          expect(describedTimeline.entries.length).toBeGreaterThan(0)

          const timeline = await widget.timeline(context)
          expect(timeline.entries.length).toBeGreaterThan(0)
          const first = timeline.entries[0]
          expect(first).toBeDefined()
          if (first !== undefined) {
            const lightTree = widget.renderEntry(first.entryId, {
              ...context,
              colorScheme: 'light',
              renderingMode: 'fullColor',
              showsContainerBackground: true,
              layoutDirection: 'ltr',
            })
            const darkTree = widget.renderEntry(first.entryId, {
              ...context,
              colorScheme: 'dark',
              renderingMode: 'accented',
              showsContainerBackground: false,
              layoutDirection: 'rtl',
            })
            expect(lightTree).toBeDefined()
            expect(darkTree).toBeDefined()
            expect(lightTree?.nodes.length).toBeGreaterThan(0)
            expect(darkTree?.nodes.length).toBeGreaterThan(0)
            if (first.url !== undefined) {
              expect(first.url.startsWith('nitrouiexample://')).toBe(true)
            }
          }
        }
      }
    })

    it('applies configuration overrides on the Configurable widget', async () => {
      const context = makeContext('large', {
        heading: 'Custom Heading',
        goal: '25',
        offset: '-5',
        compact: 'true',
        theme: 'emerald',
        badge: 'pro',
        project: 'widgets',
        workspace: JSON.stringify(workspaceEntityOptions[0]),
        assignee: JSON.stringify({ displayName: 'Ada Lovelace', handle: 'ada@margelo.com' }),
        office: JSON.stringify({ name: 'Margelo HQ', locality: 'Vienna', country: 'Austria', latitude: 48.2082, longitude: 16.3738 }),
        attachment: JSON.stringify({ filename: 'roadmap.pdf', mimeType: 'application/pdf' }),
      })
      const timeline = await configurableWidget.timeline(context)
      expect(timeline.entries.length).toBe(1)
      const entry = timeline.entries[0]
      expect(entry?.url).toBe('nitrouiexample://widgets/configurable/emerald')
      const rendered = entry === undefined ? undefined : configurableWidget.renderEntry(entry.entryId, { ...context, colorScheme: 'dark', renderingMode: 'vibrant' })
      expect(rendered?.nodes.length).toBeGreaterThan(0)
    })

    it('fetches live HTTP data in the Extension Fetch widget', async () => {
      writeNetworkConfig(`${BASE}/get`)
      const context = makeContext('medium')
      const timeline = await networkWidget.timeline(context)
      expect(timeline.entries.length).toBe(1)
      const entry = timeline.entries[0]
      const rendered = entry === undefined ? undefined : networkWidget.renderEntry(entry.entryId, context)
      expect(rendered?.nodes.length).toBeGreaterThan(0)
      writeNetworkConfig(defaultNetworkURL)
    })

    it('executes interactive widget actions against App Group data and MMKV', async () => {
      await interactiveWidget.perform(JSON.stringify({ name: 'increment', payload: { step: 3 } }), undefined)
      expect(readInteractiveState().count).toBe(3)

      await interactiveWidget.perform(JSON.stringify({ name: 'bumpMmkv', payload: null }), undefined)
      expect(readMMKVCounter()).toBe(1)

      await interactiveWidget.perform(JSON.stringify({ name: 'toggleEnabled', payload: null }), true)
      expect(readInteractiveState().enabled).toBe(true)

      await interactiveWidget.perform(JSON.stringify({ name: 'reset', payload: null }), undefined)
      expect(readInteractiveState().count).toBe(0)
      expect(readInteractiveState().enabled).toBe(false)
      expect(readMMKVCounter()).toBe(0)
    })
  })

  describe('Live Activities & Control Center Controls', () => {
    it('renders all Live Activity regions for active and stale states', () => {
      const now = Date.now()
      const attributes = JSON.stringify({ task: 'Harness Run' })
      const state = JSON.stringify({ start: now, end: now + 600_000, step: 2, totalSteps: 5, paused: false })

      const activeTrees = focusActivity.render(attributes, state, false, 'medium', false)
      expect(activeTrees.lockScreen.nodes.length).toBeGreaterThan(0)
      expect(activeTrees.compactLeading?.nodes.length).toBeGreaterThan(0)
      expect(activeTrees.compactTrailing?.nodes.length).toBeGreaterThan(0)
      expect(activeTrees.minimal?.nodes.length).toBeGreaterThan(0)
      expect(activeTrees.expandedLeading?.nodes.length).toBeGreaterThan(0)
      expect(activeTrees.expandedCenter?.nodes.length).toBeGreaterThan(0)
      expect(activeTrees.expandedTrailing?.nodes.length).toBeGreaterThan(0)
      expect(activeTrees.expandedBottom?.nodes.length).toBeGreaterThan(0)
      expect(activeTrees.url).toBe('nitrouiexample://widgets/activity')
      expect(activeTrees.systemActionForegroundColor).toBe('#38BDF8')

      const smallTrees = focusActivity.render(attributes, state, false, 'small', true)
      expect(smallTrees.lockScreen.nodes.length).toBeGreaterThan(0)

      const staleTrees = focusActivity.render(attributes, state, true, 'medium', false)
      expect(staleTrees.lockScreen.nodes.length).toBeGreaterThan(0)

      expect(() => focusActivity.render(JSON.stringify({ bad: true }), state, false, 'medium', false)).toThrow()
    })

    it('checks LiveActivities runtime APIs and UTF-8 size validation', () => {
      expect(typeof LiveActivities.enabled).toBe('boolean')
      expect(Array.isArray(LiveActivities.list())).toBe(true)

      const unsubStatus = LiveActivities.addStatusListener(() => {})
      const unsubToken = LiveActivities.addPushTokenListener(() => {})
      const unsubStartToken = LiveActivities.addPushToStartTokenListener(() => {})
      unsubStatus()
      unsubToken()
      unsubStartToken()

      if (Platform.OS === 'ios') {
        const oversized = '🚀'.repeat(1200)
        expect(() => LiveActivities.start('example-focus', { task: oversized }, { start: 0, end: 1, step: 1, totalSteps: 1, paused: false })).toThrow()
      }
    })

    it('runs button and toggle Control Center definitions', async () => {
      const initialPulse = await pulseControl.state({})
      expect(initialPulse.title).toBe('Pulse (0)')
      await pulseControl.perform(undefined, { step: '3' })
      const afterPulse = await pulseControl.state({ step: '3' })
      expect(afterPulse.title).toBe('Pulse (3)')
      expect(afterPulse.status).toBe('+3')

      const initialQuiet = await quietModeControl.state({})
      expect(initialQuiet.isOn).toBe(false)
      expect(initialQuiet.status).toBe('Active')

      await quietModeControl.perform(true, {})
      const enabledQuiet = await quietModeControl.state({})
      expect(enabledQuiet.isOn).toBe(true)
      expect(enabledQuiet.status).toBe('Silenced')

      await quietModeControl.perform(false, {})
      const disabledQuiet = await quietModeControl.state({})
      expect(disabledQuiet.isOn).toBe(false)
    })
  })

  describe('Reloads, Placed Widgets, Options & Listeners', () => {
    it('supports reloads, dynamic options, placed widgets, and listeners without throwing', async () => {
      const options = dynamicProjectOptionSets[0]
      if (options !== undefined) {
        expect(() => Widgets.setParameterOptions('example-configurable', 'project', options)).not.toThrow()
      }
      expect(() => Widgets.setEntityOptions('example-configurable', 'workspace', workspaceEntityOptions)).not.toThrow()
      expect(() => Widgets.reloadTimelines('example-typography')).not.toThrow()
      expect(() => Widgets.reloadAllTimelines()).not.toThrow()
      expect(() => Widgets.reloadControls('example-pulse')).not.toThrow()
      expect(() => Widgets.reloadAllControls()).not.toThrow()
      expect(() => Widgets.invalidateRecommendations()).not.toThrow()
      expect(typeof Widgets.canPinWidgets).toBe('boolean')
      expect(typeof (await Widgets.updatePreview('example-visuals'))).toBe('boolean')
      const stopPush = Widgets.addPushTokenListener(() => {})
      const stopControlPush = Widgets.addControlPushTokenListener(() => {})
      stopPush()
      stopControlPush()

      const placed = await Widgets.getPlacedWidgets()
      expect(Array.isArray(placed)).toBe(true)

      const unsubAction = Widgets.addActionListener(() => {})
      const unsubLink = Linking.addURLListener(() => {})
      unsubAction()
      unsubLink()
    })
  })
})
