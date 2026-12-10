import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Linking } from 'nitro-links'
import { Platform } from 'nitro-ui-core'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, useColorScheme, useSafeAreaInsets, View } from 'nitro-ui-renderer'
import { LiveActivities, Widgets, type PlacedWidget, type WidgetActionEvent, type WidgetFamily } from 'nitro-ui-widgets'
import { WidgetPreview } from 'nitro-ui-widget-preview'
import { Text } from './Text'
import { exampleWidgetEntries } from '../widgets/registry'
import {
  defaultNetworkURL,
  dynamicProjectOptionSets,
  readInteractiveState,
  readNetworkConfig,
  readPulseState,
  readQuietModeState,
  workspaceEntityOptions,
  writeInteractiveState,
  writeMMKVCounter,
  writeNetworkConfig,
  writePulseState,
  writeQuietModeState,
} from '../widgets/state'

const preloadURLs: ReadonlyArray<{ label: string; url: string }> = [
  { label: 'picsum (HTTPS)', url: 'https://picsum.photos/id/237/200/200' },
  { label: 'test-server (127.0.0.1:9876)', url: 'http://127.0.0.1:9876/image/png' },
]

const networkURLs: ReadonlyArray<{ label: string; url: string }> = [
  { label: 'test-server /get', url: defaultNetworkURL },
  { label: 'httpbin.org /get', url: 'https://httpbin.org/get' },
]

const configThemes: ReadonlyArray<'indigo' | 'emerald' | 'amber'> = ['indigo', 'emerald', 'amber']
const configBadges: ReadonlyArray<string | undefined> = [undefined, 'beta', 'pro']
const configProjects: ReadonlyArray<string | undefined> = [undefined, 'nitro-ui', 'widgets', 'ios']

// Captures any deep link received before WidgetsScreen mounts so tapping a widget always shows up.
let latestDeepLink: string | undefined
const deepLinkSubscribers = new Set<(url: string) => void>()
let deepLinkListening = false

export function ensureWidgetDeepLinkListener(): void {
  if (deepLinkListening) return
  deepLinkListening = true
  Linking.addURLListener((url) => {
    latestDeepLink = url
    for (const subscriber of deepLinkSubscribers) subscriber(url)
  })
}

function ActionButton({ label, active = false, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  const onPressRef = useRef(onPress)
  onPressRef.current = onPress
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => onPressRef.current()
    return [tap]
  }, [])

  const background = active ? '#4F46E5' : 'rgba(120, 120, 128, 0.18)'
  return (
    <View
      style={{ background: background, cornerRadius: 10, cornerCurve: 'continuous' }}
      layout={{ paddingVertical: 8, paddingHorizontal: 12, marginRight: 8, marginBottom: 8 }}
      gestureRecognizers={gestures}
    >
      <Text fontSize={13} fontWeight="semibold" color={active ? '#FFFFFF' : undefined}>
        {label}
      </Text>
    </View>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const isDark = useColorScheme() === 'dark'
  const cardBackground = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(120, 120, 128, 0.08)'
  return (
    <View
      style={{ background: cardBackground, cornerRadius: 14, cornerCurve: 'continuous' }}
      layout={{ padding: 14, marginBottom: 14 }}
    >
      <Text fontSize={16} fontWeight="bold" layout={{ marginBottom: 8 }}>
        {title}
      </Text>
      {children}
    </View>
  )
}

export function WidgetsScreen() {
  const insets = useSafeAreaInsets()
  const isDark = useColorScheme() === 'dark'
  const mutedColor = isDark ? '#9CA3AF' : '#4B5563'

  const [selectedIndex, setSelectedIndex] = useState(0)
  const selectedEntry = exampleWidgetEntries[selectedIndex] ?? exampleWidgetEntries[0]
  if (selectedEntry === undefined) throw new Error('exampleWidgetEntries must not be empty.')
  const [family, setFamily] = useState<WidgetFamily>(selectedEntry.widget.families[0] ?? 'small')
  const [previewMode, setPreviewMode] = useState<'timeline' | 'placeholder'>('timeline')
  const [previewVersion, setPreviewVersion] = useState(0)
  const [previewError, setPreviewError] = useState<string | undefined>(undefined)

  // Configurable preview overrides
  const [themeIndex, setThemeIndex] = useState(0)
  const [badgeIndex, setBadgeIndex] = useState(0)
  const [projectIndex, setProjectIndex] = useState(0)
  const [compact, setCompact] = useState(false)
  const [goal, setGoal] = useState(10)

  // Shared state readouts
  const [interactive, setInteractive] = useState(() => readInteractiveState())
  const [pulse, setPulse] = useState(() => readPulseState())
  const [quietMode, setQuietMode] = useState(() => readQuietModeState())
  const [networkURLIndex, setNetworkURLIndex] = useState(() => {
    const current = readNetworkConfig().url
    const idx = networkURLs.findIndex((item) => item.url === current)
    return idx >= 0 ? idx : 0
  })
  const [optionSetIndex, setOptionSetIndex] = useState(0)
  const [preloadURLIndex, setPreloadURLIndex] = useState(0)
  const [preloadStatus, setPreloadStatus] = useState('Not preloaded yet')
  const [placed, setPlaced] = useState<ReadonlyArray<PlacedWidget>>([])
  const [placedStatus, setPlacedStatus] = useState('Tap "Inspect Placed" to query')
  const [pinStatus, setPinStatus] = useState(() => (Widgets.canPinWidgets ? 'Pinning supported' : 'Not supported on this platform/launcher'))
  const [widgetPushSummary, setWidgetPushSummary] = useState('None')
  const [controlPushSummary, setControlPushSummary] = useState('None')

  // Live Activity state (iOS)
  const [activityId, setActivityId] = useState<string | undefined>(() => {
    const active = LiveActivities.list().find((item) => item.kind === 'example-focus' && item.status === 'active')
    return active?.id
  })
  const [activityStep, setActivityStep] = useState(1)
  const [activityPaused, setActivityPaused] = useState(false)
  const [activityStatus, setActivityStatus] = useState('Idle')
  const [pushTokenSummary, setPushTokenSummary] = useState('None')

  // Deep link and action log
  const [openedURL, setOpenedURL] = useState<string | undefined>(latestDeepLink)
  const [actionLog, setActionLog] = useState<ReadonlyArray<string>>([])

  const refreshState = useCallback(() => {
    setInteractive(readInteractiveState())
    setPulse(readPulseState())
    setQuietMode(readQuietModeState())
    setPreviewVersion((value) => value + 1)
  }, [])

  useEffect(() => {
    ensureWidgetDeepLinkListener()
    const onURL = (url: string) => setOpenedURL(url)
    deepLinkSubscribers.add(onURL)
    if (latestDeepLink !== undefined) setOpenedURL(latestDeepLink)
    return () => {
      deepLinkSubscribers.delete(onURL)
    }
  }, [])

  useEffect(() => {
    return Widgets.addActionListener((event: WidgetActionEvent) => {
      const time = new Date().toTimeString().slice(0, 8)
      const details = `${time} [${event.kind}] ${event.name} value=${String(event.value)} payload=${JSON.stringify(event.payload)}`
      setActionLog((previous) => [details, ...previous].slice(0, 8))
      refreshState()
    })
  }, [refreshState])

  useEffect(() => {
    Widgets.setEntityOptions('example-configurable', 'workspace', workspaceEntityOptions)
    const stopWidgetPush = Widgets.addPushTokenListener((event) => {
      setWidgetPushSummary(`${event.token.slice(0, 12)}... (${event.widgets.length} widgets)`)
    })
    const stopControlPush = Widgets.addControlPushTokenListener((event) => {
      const first = event.controls[0]
      setControlPushSummary(first === undefined ? 'None' : `${first.kind}:${first.token.slice(0, 10)}... (${event.controls.length})`)
    })
    return () => {
      stopWidgetPush()
      stopControlPush()
    }
  }, [])

  useEffect(() => {
    if (Platform.OS !== 'ios') return
    const stopStatus = LiveActivities.addStatusListener((id, status) => {
      setActivityStatus(`${id.slice(0, 8)} -> ${status}`)
      if (status === 'ended' || status === 'dismissed') {
        setActivityId((current) => (current === id ? undefined : current))
      }
    })
    const stopPush = LiveActivities.addPushTokenListener((id, token) => {
      setPushTokenSummary(`activity(${id.slice(0, 6)}): ${token.slice(0, 12)}...`)
    })
    const stopStartPush = LiveActivities.addPushToStartTokenListener((token) => {
      setPushTokenSummary(`pushToStart: ${token.slice(0, 12)}...`)
    })
    return () => {
      stopStatus()
      stopPush()
      stopStartPush()
    }
  }, [])

  const selectWidget = (index: number) => {
    const entry = exampleWidgetEntries[index]
    if (entry === undefined) return
    setSelectedIndex(index)
    setPreviewError(undefined)
    if (entry.widget.families.includes(family) === false) {
      setFamily(entry.widget.families[0] ?? 'small')
    }
  }

  const previewConfig = useMemo<Record<string, string> | undefined>(() => {
    if (selectedEntry.widget.kind !== 'example-configurable') return undefined
    const theme = configThemes[themeIndex] ?? 'indigo'
    const badge = configBadges[badgeIndex]
    const project = configProjects[projectIndex]
    const result: Record<string, string> = {
      heading: 'Nitro Preview',
      goal: String(goal),
      offset: '-2',
      compact: compact ? 'true' : 'false',
      theme: theme,
    }
    if (badge !== undefined) result.badge = badge
    if (project !== undefined) result.project = project
    return result
  }, [selectedEntry.widget.kind, themeIndex, badgeIndex, projectIndex, compact, goal])

  const inspectPlaced = () => {
    setPlacedStatus('Querying...')
    Widgets.getPlacedWidgets()
      .then((list) => {
        setPlaced(list)
        setPlacedStatus(list.length === 0 ? 'No widgets placed on home screen' : `${list.length} widget(s) placed`)
      })
      .catch((error: unknown) => {
        setPlacedStatus(`Error: ${error instanceof Error ? error.message : String(error)}`)
      })
  }

  const runPreload = () => {
    const source = preloadURLs[preloadURLIndex] ?? preloadURLs[0]
    if (source === undefined) return
    setPreloadStatus(`Downloading ${source.label}...`)
    Widgets.preloadImages([{ key: 'example-avatar', url: source.url }])
      .then(() => {
        Widgets.reloadTimelines('example-visuals')
        setPreloadStatus(`Preloaded example-avatar from ${source.label}`)
        setPreviewVersion((value) => value + 1)
      })
      .catch((error: unknown) => {
        setPreloadStatus(`Preload failed: ${error instanceof Error ? error.message : String(error)}`)
      })
  }

  const clearPreload = () => {
    Widgets.removeImage('example-avatar')
    Widgets.reloadTimelines('example-visuals')
    setPreloadStatus('Removed example-avatar')
    setPreviewVersion((value) => value + 1)
  }

  const applyDynamicOptions = (nextIndex: number) => {
    const options = dynamicProjectOptionSets[nextIndex] ?? dynamicProjectOptionSets[0]
    if (options === undefined) return
    Widgets.setParameterOptions('example-configurable', 'project', options)
    setOptionSetIndex(nextIndex)
  }

  const startActivity = () => {
    const now = Date.now()
    const end = now + 15 * 60_000
    try {
      const id = LiveActivities.start(
        'example-focus',
        { task: 'Test Nitro Widgets' },
        { start: now, end: end, step: 1, totalSteps: 5, paused: false },
        { staleDate: new Date(end) },
      )
      setActivityId(id)
      setActivityStep(1)
      setActivityPaused(false)
      setActivityStatus(`Started ${id.slice(0, 8)}`)
    } catch (error) {
      setActivityStatus(`Start failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const updateActivity = (nextStep: number, nextPaused: boolean) => {
    if (activityId === undefined) return
    const now = Date.now()
    const end = now + 15 * 60_000
    LiveActivities.update(
      activityId,
      { start: now - 2 * 60_000, end: end, step: nextStep, totalSteps: 5, paused: nextPaused },
      { staleDate: new Date(end) },
    )
      .then(() => {
        setActivityStep(nextStep)
        setActivityPaused(nextPaused)
        setActivityStatus(`Updated step ${nextStep}/5 (${nextPaused ? 'paused' : 'running'})`)
      })
      .catch((error: unknown) => {
        setActivityStatus(`Update failed: ${error instanceof Error ? error.message : String(error)}`)
      })
  }

  const endActivity = (dismissal: 'immediate' | 'default') => {
    if (activityId === undefined) return
    const id = activityId
    LiveActivities.end(id, { dismissal: dismissal })
      .then(() => {
        setActivityId(undefined)
        setActivityStatus(`Ended ${id.slice(0, 8)} (${dismissal})`)
      })
      .catch((error: unknown) => {
        setActivityStatus(`End failed: ${error instanceof Error ? error.message : String(error)}`)
      })
  }

  const currentPreload = preloadURLs[preloadURLIndex] ?? preloadURLs[0]
  const currentNetwork = networkURLs[networkURLIndex] ?? networkURLs[0]
  const activeOptionSet = dynamicProjectOptionSets[optionSetIndex] ?? dynamicProjectOptionSets[0]

  return (
    <View
      layout={{
        flex: 1,
        paddingRight: insets.right,
        paddingLeft: insets.left,
      }}
    >
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent layout={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
          <Section title="1. Widget Picker & Sizes">
            <Text fontSize={13} color={mutedColor} layout={{ marginBottom: 10 }}>
              {selectedEntry.subtitle} ({selectedEntry.widget.kind})
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              {exampleWidgetEntries.map((entry, index) => (
                <ActionButton
                  key={entry.widget.kind}
                  label={entry.title}
                  active={index === selectedIndex}
                  onPress={() => selectWidget(index)}
                />
              ))}
            </View>
            <Text fontSize={13} fontWeight="semibold" layout={{ marginBottom: 6 }}>
              Size / Family
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              {selectedEntry.widget.families.map((item) => (
                <ActionButton key={item} label={item} active={item === family} onPress={() => setFamily(item)} />
              ))}
            </View>
            {Platform.OS === 'ios' ? (
              <View layout={{ alignItems: 'center', marginTop: 6 }}>
                <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
                  <ActionButton
                    label="Mode: timeline"
                    active={previewMode === 'timeline'}
                    onPress={() => setPreviewMode('timeline')}
                  />
                  <ActionButton
                    label="Mode: placeholder"
                    active={previewMode === 'placeholder'}
                    onPress={() => setPreviewMode('placeholder')}
                  />
                  <ActionButton label="Refresh Preview" onPress={() => setPreviewVersion((value) => value + 1)} />
                </View>
                {selectedEntry.widget.kind === 'example-configurable' ? (
                  <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
                    <ActionButton
                      label={`Theme: ${configThemes[themeIndex] ?? 'indigo'}`}
                      onPress={() => setThemeIndex((value) => (value + 1) % configThemes.length)}
                    />
                    <ActionButton
                      label={`Badge: ${configBadges[badgeIndex] ?? 'none'}`}
                      onPress={() => setBadgeIndex((value) => (value + 1) % configBadges.length)}
                    />
                    <ActionButton
                      label={`Project: ${configProjects[projectIndex] ?? 'unset'}`}
                      onPress={() => setProjectIndex((value) => (value + 1) % configProjects.length)}
                    />
                    <ActionButton label={`Goal: ${goal}`} onPress={() => setGoal((value) => (value >= 30 ? 10 : value + 5))} />
                    <ActionButton label={`Compact: ${compact ? 'true' : 'false'}`} onPress={() => setCompact((value) => value === false)} />
                  </View>
                ) : null}
                <WidgetPreview
                  key={`${selectedEntry.widget.kind}-${family}-${previewMode}-${previewVersion}`}
                  widget={selectedEntry.widget}
                  family={family}
                  mode={previewMode}
                  configuration={previewConfig}
                  scheme="nitrouiexample"
                  onError={(error) => setPreviewError(error instanceof Error ? error.message : String(error))}
                />
                {previewError !== undefined ? (
                  <Text fontSize={12} color="#EF4444" layout={{ marginTop: 6 }}>
                    Preview error: {previewError}
                  </Text>
                ) : null}
              </View>
            ) : (
              <Text fontSize={13} color={mutedColor}>
                Android renders widgets directly through Jetpack Glance on the home screen. Add any of the 7 NitroUI Example widgets from the launcher widget picker and resize between small, medium, and large.
              </Text>
            )}
          </Section>

          <Section title="2. Shared Data, MMKV & Timelines">
            <Text fontSize={13} color={mutedColor} layout={{ marginBottom: 6 }}>
              App Group: {Widgets.appGroup ?? 'none (Android in-process)'}
            </Text>
            <Text fontSize={13} layout={{ marginBottom: 8 }}>
              {`Interactive Data: count=${interactive.count}, enabled=${interactive.enabled ? 'true' : 'false'}, note="${interactive.note}" | Shared MMKV: ${interactive.mmkvCount}`}
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <ActionButton
                label="+1 App Group Data"
                onPress={() => {
                  const next = writeInteractiveState({
                    count: interactive.count + 1,
                    enabled: interactive.enabled,
                    note: 'Updated from app',
                  })
                  setInteractive(next)
                  setPreviewVersion((value) => value + 1)
                }}
              />
              <ActionButton
                label="Toggle Enabled"
                onPress={() => {
                  const next = writeInteractiveState({
                    count: interactive.count,
                    enabled: interactive.enabled === false,
                    note: interactive.enabled ? 'Disabled from app' : 'Enabled from app',
                  })
                  setInteractive(next)
                  setPreviewVersion((value) => value + 1)
                }}
              />
              <ActionButton
                label="+1 Shared MMKV"
                onPress={() => {
                  writeMMKVCounter(interactive.mmkvCount + 1)
                  Widgets.reloadTimelines('example-interactive')
                  refreshState()
                }}
              />
              <ActionButton
                label="Remove Data"
                onPress={() => {
                  Widgets.removeData('example-interactive')
                  writeMMKVCounter(0)
                  refreshState()
                }}
              />
              <ActionButton
                label="Reload Selected"
                onPress={() => {
                  Widgets.reloadTimelines(selectedEntry.widget.kind)
                  setPreviewVersion((value) => value + 1)
                }}
              />
              <ActionButton
                label="Reload All"
                onPress={() => {
                  Widgets.reloadAllTimelines()
                  setPreviewVersion((value) => value + 1)
                }}
              />
              <ActionButton label="Inspect Placed" onPress={inspectPlaced} />
            </View>
            <Text fontSize={12} color={mutedColor} layout={{ marginTop: 4 }}>
              {placedStatus}
            </Text>
            {placed.map((item, index) => (
              <Text key={`${item.kind}-${item.family}-${index}`} fontSize={12} color={mutedColor}>
                - {item.kind} ({item.family})
              </Text>
            ))}
          </Section>

          <Section title="3. Preloaded Images, Dynamic Options & Fetch">
            <Text fontSize={13} color={mutedColor} layout={{ marginBottom: 6 }}>
              Preload source: {currentPreload?.label ?? ''} | {preloadStatus}
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              <ActionButton label="Preload example-avatar" onPress={runPreload} />
              <ActionButton
                label="Switch Image URL"
                onPress={() => setPreloadURLIndex((value) => (value + 1) % preloadURLs.length)}
              />
              <ActionButton label="Remove Image" onPress={clearPreload} />
            </View>

            <Text fontSize={13} color={mutedColor} layout={{ marginBottom: 6 }}>
              Dynamic options (project): {(activeOptionSet ?? []).map((item) => item.title).join(', ')}
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              <ActionButton
                label="Set Options Set 1"
                active={optionSetIndex === 0}
                onPress={() => applyDynamicOptions(0)}
              />
              <ActionButton
                label="Set Options Set 2"
                active={optionSetIndex === 1}
                onPress={() => applyDynamicOptions(1)}
              />
            </View>

            <Text fontSize={13} color={mutedColor} layout={{ marginBottom: 6 }}>
              Extension Fetch URL: {currentNetwork?.url ?? defaultNetworkURL}
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {networkURLs.map((item, index) => (
                <ActionButton
                  key={item.url}
                  label={item.label}
                  active={index === networkURLIndex}
                  onPress={() => {
                    writeNetworkConfig(item.url)
                    setNetworkURLIndex(index)
                    setPreviewVersion((value) => value + 1)
                  }}
                />
              ))}
            </View>
          </Section>

          <Section title="4. Live Activities, Controls, Pinning & Push">
            <Text fontSize={13} color={mutedColor} layout={{ marginBottom: 6 }}>
              {`Live Activities enabled: ${LiveActivities.enabled ? 'true' : 'false'} | Active: ${activityId === undefined ? 'none' : activityId.slice(0, 8)} | ${activityStatus}`}
            </Text>
            <Text fontSize={12} color={mutedColor} layout={{ marginBottom: 8 }}>
              Activity Push: {pushTokenSummary} | Widget Push: {widgetPushSummary} | Control Push: {controlPushSummary}
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              <ActionButton label="Start Focus" onPress={startActivity} />
              <ActionButton
                label={`Step ${activityStep}/5 -> +1`}
                onPress={() => updateActivity(activityStep >= 5 ? 1 : activityStep + 1, activityPaused)}
              />
              <ActionButton
                label={activityPaused ? 'Resume' : 'Pause'}
                onPress={() => updateActivity(activityStep, activityPaused === false)}
              />
              <ActionButton label="End Immediate" onPress={() => endActivity('immediate')} />
              <ActionButton label="End Default" onPress={() => endActivity('default')} />
              <ActionButton
                label="List Activities"
                onPress={() => {
                  const list = LiveActivities.list()
                  setActivityStatus(
                    list.length === 0
                      ? '0 live activities'
                      : list.map((item) => `${item.kind}:${item.status}`).join(', '),
                  )
                }}
              />
            </View>

            <Text fontSize={13} color={mutedColor} layout={{ marginBottom: 6 }}>
              {`Controls / QS Tiles: Pulse taps=${pulse.taps} | Quiet Mode=${quietMode.quiet ? 'Silenced' : 'Active'}`}
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              <ActionButton
                label="Pulse +1"
                onPress={() => {
                  setPulse(writePulseState(pulse.taps + 1))
                }}
              />
              <ActionButton
                label="Toggle Quiet Mode"
                onPress={() => {
                  setQuietMode(writeQuietModeState(quietMode.quiet === false))
                }}
              />
              <ActionButton
                label="Reload All Controls"
                onPress={() => {
                  Widgets.reloadAllControls()
                }}
              />
              <ActionButton
                label="Invalidate Recommendations"
                onPress={() => {
                  Widgets.invalidateRecommendations()
                }}
              />
            </View>

            <Text fontSize={13} color={mutedColor} layout={{ marginBottom: 6 }}>
              Android Pinning: {pinStatus}
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <ActionButton
                label="Pin Selected Widget"
                onPress={() => {
                  Widgets.requestPin(selectedEntry.widget.kind)
                    .then((ok) => setPinStatus(ok ? `Requested pin for ${selectedEntry.widget.kind}` : 'Pin request declined or unsupported'))
                    .catch((error: unknown) => setPinStatus(`Pin error: ${error instanceof Error ? error.message : String(error)}`))
                }}
              />
              <ActionButton
                label="Update Android 15+ Preview"
                onPress={() => {
                  Widgets.updatePreview(selectedEntry.widget.kind)
                    .then((ok) => setPinStatus(ok ? `Updated live preview for ${selectedEntry.widget.kind}` : 'Runtime preview requires Android 15+'))
                    .catch((error: unknown) => setPinStatus(`Preview error: ${error instanceof Error ? error.message : String(error)}`))
                }}
              />
            </View>
          </Section>

          <Section title="5. Deep Links & Action Events">
            <Text fontSize={13} layout={{ marginBottom: 6 }}>
              Last Deep Link: {openedURL ?? 'None yet (tap a widget or Link)'}
            </Text>
            <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
              <ActionButton
                label="Clear Log"
                onPress={() => {
                  latestDeepLink = undefined
                  setOpenedURL(undefined)
                  setActionLog([])
                }}
              />
            </View>
            {actionLog.length === 0 ? (
              <Text fontSize={12} color={mutedColor}>
                No widget actions received yet. Tap a Button or Toggle on the Interactive widget or a Control Center control.
              </Text>
            ) : (
              actionLog.map((line, index) => (
                <Text key={`${index}-${line}`} fontSize={12} color={mutedColor} layout={{ marginBottom: 2 }}>
                  {line}
                </Text>
              ))
            )}
          </Section>
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}
