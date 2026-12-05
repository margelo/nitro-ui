import { useEffect, useState } from 'react'
import { AppState, type AppStateStatus } from 'nitro-ui-core'
import { View } from 'nitro-ui-renderer'
import { Text } from './Text'

export function AppStateScreen() {
  const [state, setState] = useState<AppStateStatus>(() => AppState.currentState)
  const [changes, setChanges] = useState<AppStateStatus[]>([])

  useEffect(() => {
    const subscription = AppState.addOnStateChangedListener((next) => {
      setState(next)
      setChanges((previous) => [...previous, next])
    })
    return subscription.remove
  }, [])

  return (
    <View layout={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text fontSize={22}>{`AppState.currentState: '${state}'`}</Text>
      <Text fontSize={15} layout={{ marginTop: 12 }}>{`Change events: ${changes.join(', ') || 'none'}`}</Text>
      <Text fontSize={14} color="gray" layout={{ marginTop: 12 }}>
        Open the app switcher or leave the app and come back.
      </Text>
    </View>
  )
}
