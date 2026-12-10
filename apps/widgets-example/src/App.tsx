import { useEffect, useMemo, useState } from 'react'
import { Linking } from 'nitro-links'
import { TapGestureRecognizer, Text, useColorScheme, View } from 'nitro-ui-renderer'
import { Widgets } from 'nitro-ui-widgets'
import { focuses, nextFocus, storedFocus } from '../widgets/focus'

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
      <Text color={0x666666ff} layout={{ marginTop: 8 }}>
        {openedURL === undefined ? 'Add the Agenda widget from the home screen.' : `Opened ${openedURL}`}
      </Text>
      <View style={{ cornerRadius: 22, background: 'rgba(120, 120, 128, 0.16)' }} layout={{ marginTop: 24, paddingVertical: 12, paddingHorizontal: 20 }} gestureRecognizers={reload}>
        <Text color={foreground}>Reload widgets</Text>
      </View>
      <View style={{ cornerRadius: 22, background: 'rgba(120, 120, 128, 0.16)' }} layout={{ marginTop: 12, paddingVertical: 12, paddingHorizontal: 20 }} gestureRecognizers={changeFocus}>
        <Text color={foreground}>Focus: {focus}</Text>
      </View>
      <Text color={0x666666ff} layout={{ marginTop: 12 }}>
        {status}
      </Text>
    </View>
  )
}
