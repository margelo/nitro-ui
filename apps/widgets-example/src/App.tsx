import { useEffect, useMemo, useRef, useState } from 'react'
import { Linking } from 'nitro-links'
import { TapGestureRecognizer, Text, useColorScheme, View } from 'nitro-ui-renderer'
import { Widgets } from 'nitro-ui-widgets'

const defaultFocus = 'Ship widgets'
const focuses = [defaultFocus, 'Write docs', 'Review PRs'] as const

function focusAt(index: number): string {
  return focuses[index] ?? defaultFocus
}

export function App() {
  const colorScheme = useColorScheme()
  const [reloads, setReloads] = useState(0)
  const [focus, setFocus] = useState(0)
  const [openedURL, setOpenedURL] = useState<string | undefined>(undefined)
  const focusIndex = useRef(0)
  // A tapped widget opens the app with nitrowidgets://events/<title>.
  useEffect(() => Linking.addURLListener(setOpenedURL), [])
  const changeFocus = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      const next = (focusIndex.current + 1) % focuses.length
      focusIndex.current = next
      setFocus(next)
      // Stored in the App Group, where the Agenda widget reads it. Setting data also reloads the widget.
      Widgets.setData('agenda', { focus: focusAt(next) })
    }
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
        <Text color={foreground}>Focus: {focusAt(focus)}</Text>
      </View>
      <Text color={0x666666ff} layout={{ marginTop: 12 }}>
        {status}
      </Text>
    </View>
  )
}
