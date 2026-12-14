import { useEffect } from 'react'
import { useOTA } from 'nitro-ota'
import { Text, View } from 'nitro-ui-renderer'

export function AppNoPress() {
  const { status, checkForUpdate, confirmReady } = useOTA({
    checkOnMount: true,
    autoDownload: false,
  })

  useEffect(() => {
    confirmReady()
  }, [confirmReady])

  return (
    <View>
      <Text>OTA status: {status}</Text>
    </View>
  )
}
