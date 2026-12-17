import { View } from 'nitro-ui-renderer'
import { Text } from './Text'
import { getRootMountCount, hasDuplicateMounts } from './mountTracker'

/** Repro for #1231: shows how many times the root was mounted since JavaScript started. */
export function RootMountsScreen() {
  const count = getRootMountCount()
  const duplicate = hasDuplicateMounts(1)
  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <Text fontSize={22}>{`Root mounts: ${count}`}</Text>
      <Text fontSize={14} color={duplicate ? 'red' : 'gray'} layout={{ marginTop: 8 }}>
        {duplicate ? 'BUG: expected 1 mount for 1 scene' : 'OK: 1 mount for 1 scene'}
      </Text>
    </View>
  )
}
