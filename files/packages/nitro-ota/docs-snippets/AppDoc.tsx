import { useEffect } from 'react'
import { useOTA } from 'nitro-ota'
import { Text, View } from 'nitro-ui-renderer'

export function App() {
  const { status, checkForUpdate, downloadUpdate, reload, confirmReady } = useOTA({
    checkOnMount: true,
    autoDownload: false,
  })

  useEffect(() => {
    confirmReady()
  }, [confirmReady])

  return (
    <View>
      <Text>OTA status: {status}</Text>
      {status === 'available' ? (
        <Text onPress={() => void downloadUpdate()}>Download update</Text>
      ) : null}
      {status === 'ready' ? (
        <Text onPress={reload}>Restart to apply</Text>
      ) : null}
    </View>
  )
}
