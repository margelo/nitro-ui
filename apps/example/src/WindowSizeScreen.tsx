import { useBreakpoint, useWindowSize, View } from 'nitro-ui-renderer'
import { Text } from './Text'

const BREAKPOINTS = {
  sm: 0,
  md: 600,
  lg: 1024,
} as const

export function WindowSizeScreen() {
  const size = useWindowSize()
  const breakpoint = useBreakpoint(BREAKPOINTS)
  const isWide = breakpoint !== 'sm'

  return (
    <View layout={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
      <Text fontSize={22}>{`Window: ${Math.round(size.width)} × ${Math.round(size.height)} pt`}</Text>
      <Text fontSize={18}>{`Breakpoint: '${breakpoint}'`}</Text>
      <View
        layout={{
          flexDirection: isWide ? 'row' : 'column',
          gap: 12,
        }}
      >
        <View
          layout={{ flex: isWide ? 1 : undefined, padding: 16 }}
          style={{ background: 'rgba(0, 122, 255, 0.16)', cornerRadius: 12 }}
        >
          <Text fontSize={15}>Primary pane</Text>
        </View>
        <View
          layout={{ flex: isWide ? 1 : undefined, padding: 16 }}
          style={{ background: 'rgba(52, 199, 89, 0.16)', cornerRadius: 12 }}
        >
          <Text fontSize={15}>{isWide ? 'Side-by-side at md+' : 'Stacked at sm'}</Text>
        </View>
      </View>
    </View>
  )
}
