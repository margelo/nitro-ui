import { createRef, useMemo, useState, type RefObject } from 'react'
import { render } from 'nitro-ui-harness'
import { TapGestureRecognizer, View, type ViewDefinitionMap } from 'nitro-ui-renderer'
import type { DriveInteraction } from './interactionTypes'
import { Screen, verifyScreen } from './screenRemount'

// Keep in step with screenPressure in BenchmarkInteraction.kt.
const rounds = 12

function ScreenHost({ label }: { label: RefObject<ViewDefinitionMap['Text']['view'] | null> }) {
  const [round, setRound] = useState(0)
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => setRound((previous) => previous + 1)
    return [tap]
  }, [])
  return (
    <View layout={{ flex: 1 }} gestureRecognizers={gestures}>
      {round > 0 && <Screen key={round} round={round} label={label} />}
    </View>
  )
}

export async function prepareScreenPressure(drive: DriveInteraction) {
  const label = createRef<ViewDefinitionMap['Text']['view']>()
  await render(<ScreenHost label={label} />)
  return {
    run: () => drive('screen-pressure'),
    verify: () => verifyScreen(label, rounds),
  }
}
