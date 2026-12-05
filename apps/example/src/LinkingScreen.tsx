import { useEffect, useMemo, useState } from 'react'
import { Linking } from 'nitro-ui-core'
import { TapGestureRecognizer, View } from 'nitro-ui-renderer'
import { Text } from './Text'

export function LinkingScreen() {
  const [initialURL, setInitialURL] = useState<string | null>(null)
  const [lastURL, setLastURL] = useState<string>()
  const [status, setStatus] = useState('')
  const [unsupported, setUnsupported] = useState<boolean>()
  const settings = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => { Linking.openSettings().catch((error: unknown) => setStatus(String(error))) }
    return gesture
  }, [])

  useEffect(() => {
    let mounted = true
    const subscription = Linking.addEventListener('url', (event) => setLastURL(event.url))
    Linking.getInitialURL().then((url) => {
      if (mounted) setInitialURL(url)
    }).catch((error: unknown) => {
      if (mounted) setStatus(String(error))
    })
    Linking.canOpenURL('https://nitro-ui.com').then((canOpen) => {
      if (mounted) setStatus(`Can open https: ${canOpen}`)
    }).catch((error: unknown) => {
      if (mounted) setStatus(String(error))
    })
    Linking.canOpenURL('nitroui-example-unhandled://items/42').then((canOpen) => {
      if (mounted) setUnsupported(canOpen)
    }).catch((error: unknown) => {
      if (mounted) setStatus(String(error))
    })
    return () => {
      mounted = false
      subscription.remove()
    }
  }, [])

  return (
    <View layout={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text fontSize={20}>{`Initial URL: ${initialURL ?? 'none'}`}</Text>
      <Text layout={{ marginTop: 16 }}>{`Last URL event: ${lastURL ?? 'none'}`}</Text>
      <Text layout={{ marginTop: 16 }}>{status}</Text>
      <Text layout={{ marginTop: 16 }}>{`Can open unhandled scheme: ${unsupported ?? 'checking'}`}</Text>
      <Text layout={{ marginTop: 24 }} gestureRecognizers={[settings]}>Open app settings</Text>
    </View>
  )
}
