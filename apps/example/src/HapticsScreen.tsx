import { useMemo } from 'react'
import {
  Haptics,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  type HapticImpactStyle,
  type HapticNotificationType,
} from 'nitro-ui-renderer'
import { Text } from './Text'

interface HapticAction {
  text: string
  play: () => void
}

const impactStyles: HapticImpactStyle[] = ['light', 'medium', 'heavy', 'soft', 'rigid']
const notificationTypes: HapticNotificationType[] = ['success', 'warning', 'error']

const impactActions: HapticAction[] = impactStyles.map((style) => ({
  text: `impact('${style}')`,
  play: () => Haptics.impact(style),
}))
const notificationActions: HapticAction[] = notificationTypes.map((type) => ({
  text: `notification('${type}')`,
  play: () => Haptics.notification(type),
}))
const selectionAction: HapticAction = { text: 'selection()', play: () => Haptics.selection() }

export function HapticsScreen() {
  return (
    <ScrollView>
      <ScrollViewContent layout={{ padding: 24 }}>
        <Text fontSize={13} color="gray" numberOfLines={1} iosRenderer="core-text">IMPACT</Text>
        {impactActions.map((action) => <Action key={action.text} action={action} />)}
        <Text fontSize={13} color="gray" numberOfLines={1} iosRenderer="core-text" layout={{ marginTop: 28 }}>NOTIFICATION</Text>
        {notificationActions.map((action) => <Action key={action.text} action={action} />)}
        <Text fontSize={13} color="gray" numberOfLines={1} iosRenderer="core-text" layout={{ marginTop: 28 }}>SELECTION</Text>
        <Action action={selectionAction} />
      </ScrollViewContent>
    </ScrollView>
  )
}

function Action({ action }: { action: HapticAction }) {
  const gesture = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = action.play
    return recognizer
  }, [action])

  return (
    <Text fontSize={17} numberOfLines={1} iosRenderer="core-text" layout={{ paddingVertical: 10 }} gestureRecognizers={[gesture]}>
      {action.text}
    </Text>
  )
}
