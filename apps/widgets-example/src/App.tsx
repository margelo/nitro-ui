import { useEffect, useMemo, useRef, useState } from 'react'
import { Linking } from 'nitro-links'
import { TapGestureRecognizer, Text, useColorScheme, View } from 'nitro-ui-renderer'
import { LiveActivities, Widgets } from 'nitro-ui-widgets'
import { WidgetPreview } from 'nitro-ui-widget-preview'
import { focuses, nextFocus, storedFocus } from '../widgets/focus'
// The app can import widgets to preview them. Their JSX compiles with the widgets runtime.
import week from '../widgets/Week.widget'

const defaultFocus = focuses[0] ?? 'Ship widgets'

export function App() {
  const colorScheme = useColorScheme()
  const [reloads, setReloads] = useState(0)
  const [focus, setFocus] = useState(() => storedFocus() ?? defaultFocus)
  const [openedURL, setOpenedURL] = useState<string | undefined>(undefined)
  // A tapped widget opens the app with nitrowidgets://events/<title>.
  useEffect(() => Linking.addURLListener(setOpenedURL), [])
  // The Agenda widget's focus button changes the focus in the App Group, so read it again.
  useEffect(() => Widgets.addActionListener(() => setFocus(storedFocus() ?? defaultFocus)), [])
  const changeFocus = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    // Stored in the App Group, where the Agenda widget reads it. Setting data also reloads the widget.
    gesture.onTap = () => setFocus(nextFocus())
    return [gesture]
  }, [])
  // Starts a 25 minute focus session as a Live Activity, or ends the running one.
  const [session, setSession] = useState<string | undefined>(() => LiveActivities.list().find((activity) => activity.kind === 'focus' && activity.status === 'active')?.id)
  const sessionRef = useRef(session)
  sessionRef.current = session
  const toggleSession = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      const id = sessionRef.current
      if (id !== undefined) {
        void LiveActivities.end(id, { dismissal: 'immediate' })
        setSession(undefined)
        return
      }
      const now = Date.now()
      const end = now + 25 * 60_000
      setSession(LiveActivities.start('focus', { task: storedFocus() ?? focuses[0] }, { start: now, end: end, paused: false }, { staleDate: new Date(end) }))
    }
    return [gesture]
  }, [])
  // The user can end the session from the Lock Screen.
  useEffect(
    () =>
      LiveActivities.addStatusListener((id, status) => {
        if (status === 'ended' || status === 'dismissed') setSession((current) => (current === id ? undefined : current))
      }),
    [],
  )
  const reload = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      Widgets.reloadAllTimelines()
      setReloads((count) => count + 1)
    }
    return [gesture]
  }, [])
  const foreground = colorScheme === 'dark' ? 'white' : 'black'
  let status: string
  if (reloads === 0) {
    status = ' '
  } else {
    const unit = reloads === 1 ? 'time' : 'times'
    status = `Asked WidgetKit to reload ${reloads} ${unit}`
  }
  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
      <Text fontSize={28} fontWeight="bold" color={foreground}>
        Nitro Widgets
      </Text>
      <WidgetPreview widget={week} family="medium" configuration={{ theme: 'forest' }} layout={{ marginTop: 24 }} />
      <Text color={0x666666ff} layout={{ marginTop: 8 }}>
        {openedURL === undefined ? 'Add the Agenda widget from the home screen.' : `Opened ${openedURL}`}
      </Text>
      <View style={{ cornerRadius: 22, background: 'rgba(120, 120, 128, 0.16)' }} layout={{ marginTop: 24, paddingVertical: 12, paddingHorizontal: 20 }} gestureRecognizers={reload}>
        <Text color={foreground}>Reload widgets</Text>
      </View>
      <View style={{ cornerRadius: 22, background: 'rgba(120, 120, 128, 0.16)' }} layout={{ marginTop: 12, paddingVertical: 12, paddingHorizontal: 20 }} gestureRecognizers={changeFocus}>
        <Text color={foreground}>Focus: {focus}</Text>
      </View>
      <View style={{ cornerRadius: 22, background: 'rgba(120, 120, 128, 0.16)' }} layout={{ marginTop: 12, paddingVertical: 12, paddingHorizontal: 20 }} gestureRecognizers={toggleSession}>
        <Text color={foreground}>{session === undefined ? 'Start a focus session' : 'End the focus session'}</Text>
      </View>
      <Text color={0x666666ff} layout={{ marginTop: 12 }}>
        {status}
      </Text>
    </View>
  )
}
