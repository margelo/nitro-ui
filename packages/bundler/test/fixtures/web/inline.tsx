import { Text, View } from 'react-nitro-renderer'

export function Card({ color, onRef }: { color: string; onRef: (view: unknown) => void }) {
  return (
    <View layout={{ flexDirection: 'row', padding: 8 }} style={{ background: 'white' }}>
      <View layout={{ width: 20, height: 20 }} style={{ background: color }} />
      <Text fontSize={13} color="#333" layout={{ marginTop: 2 }}>static text</Text>
      <Text numberOfLines={2} ellipsizeMode="clip" layout={{ maxHeight: 60 }}>clipped text</Text>
      <View ref={onRef} />
    </View>
  )
}
