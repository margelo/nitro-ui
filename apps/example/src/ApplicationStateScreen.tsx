import { useEffect, useState } from 'react'
import { Application, type ApplicationState, View } from 'nitro-ui-renderer'
import { Text } from './Text'

export function ApplicationStateScreen() {
  const [state, setState] = useState<ApplicationState>(() => Application.state)
  const [changes, setChanges] = useState<ApplicationState[]>([])

  useEffect(() => {
    const subscription = Application.addOnStateChangedListener((next) => {
      setState(next)
      setChanges((previous) => [...previous, next])
    })
    return subscription.remove
  }, [])

  return (
    <View layout={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text fontSize={22}>{`Application.state: '${state}'`}</Text>
      <Text fontSize={15} layout={{ marginTop: 12 }}>{`Change events: ${changes.join(', ') || 'none'}`}</Text>
      <Text fontSize={14} color="gray" layout={{ marginTop: 12 }}>
        Open the app switcher or leave the app and come back.
      </Text>
    </View>
  )
}
