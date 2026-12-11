import { useEffect, useMemo, useState } from 'react'
import { Linking } from 'nitro-links'
import { TapGestureRecognizer, View } from 'nitro-ui-renderer'
import { Text } from './Text'

export function LinkingScreen() {
  const [checks, setChecks] = useState<{ initialURL: string | null; canOpenHTTPS: boolean; canOpenUnhandled: boolean }>()
  const [lastURL, setLastURL] = useState<string>()
  const [settingsError, setSettingsError] = useState<string>()
  const settings = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => { Linking.openSettings().catch((error: unknown) => setSettingsError(String(error))) }
    return gesture
  }, [])

  useEffect(() => {
    let active = true
    void Promise.all([
      Linking.getInitialURL(),
      Linking.canOpenURL('https://nitro-ui.com'),
      Linking.canOpenURL('nitroui-example-unhandled://items/42'),
    ]).then(([initialURL, canOpenHTTPS, canOpenUnhandled]) => {
      if (active) setChecks({ initialURL: initialURL, canOpenHTTPS: canOpenHTTPS, canOpenUnhandled: canOpenUnhandled })
    })
    const subscription = Linking.addOnURLReceivedListener(setLastURL)
    return () => {
      active = false
      subscription.remove()
    }
  }, [])

  return (
    <View layout={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text fontSize={20}>{`Initial URL: ${checks === undefined ? 'checking' : checks.initialURL ?? 'none'}`}</Text>
      <Text layout={{ marginTop: 16 }}>{`Last URL event: ${lastURL ?? 'none'}`}</Text>
      <Text layout={{ marginTop: 16 }}>{`Can open https: ${checks?.canOpenHTTPS ?? 'checking'}`}</Text>
      <Text layout={{ marginTop: 16 }}>{`Can open unhandled scheme: ${checks?.canOpenUnhandled ?? 'checking'}`}</Text>
      <Text layout={{ marginTop: 24 }} gestureRecognizers={[settings]}>Open app settings</Text>
      {settingsError === undefined ? null : <Text layout={{ marginTop: 16 }}>{settingsError}</Text>}
    </View>
  )
}
