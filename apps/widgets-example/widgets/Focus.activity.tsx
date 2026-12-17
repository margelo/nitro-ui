import { Column, DateText, defineLiveActivity, Icon, ProgressBar, ProgressRing, Row, Spacer, Text } from 'nitro-ui-widgets'

/** What the app passes to `LiveActivities.start('focus', ...)`. */
interface FocusAttributes {
  task: string
}

/** What the app passes to `start` and `update`. Times are milliseconds since the Unix epoch. */
interface FocusState {
  start: number
  end: number
  paused: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

// Checks the JSON, since an older app version may have started the activity.
function parse(json: { attributes: unknown; state: unknown }): { attributes: FocusAttributes; state: FocusState } {
  const { attributes, state } = json
  if (isRecord(attributes) === false || typeof attributes.task !== 'string') throw new Error('Focus attributes need a task.')
  if (isRecord(state) === false || typeof state.start !== 'number' || typeof state.end !== 'number' || typeof state.paused !== 'boolean') {
    throw new Error('Focus state needs start, end and paused.')
  }
  return { attributes: { task: attributes.task }, state: { start: state.start, end: state.end, paused: state.paused } }
}

// A focus session: a countdown on the Lock Screen and in the Dynamic Island, which iOS advances by itself.
export default defineLiveActivity({
  kind: 'focus',
  parse: parse,
  render(focus, session, context) {
    const start = new Date(session.start)
    const end = new Date(session.end)
    const color = session.paused || context.isStale ? 'secondary' : 'indigo'
    const icon = <Icon image={{ sfSymbol: session.paused ? 'pause.circle.fill' : 'timer' }} color={color} />
    return {
      url: '/focus',
      keylineTint: 'indigo',
      lockScreen: (
        <Column alignment="start" spacing={8} padding={16}>
          <Row spacing={6}>
            {icon}
            <Text variant="headline" maxLines={1}>
              {focus.task}
            </Text>
            <Spacer />
            {session.paused ? <Text color="secondary">Paused</Text> : <DateText date={end} format="timer" monospaced weight="semibold" />}
          </Row>
          <ProgressBar start={start} end={end} color={color} />
        </Column>
      ),
      compact: {
        leading: icon,
        trailing: session.paused ? <Text color="secondary">Paused</Text> : <DateText date={end} format="timer" monospaced width={44} />,
      },
      minimal: <ProgressRing start={start} end={end} color={color} />,
      expanded: {
        leading: icon,
        center: (
          <Text variant="headline" maxLines={1}>
            {focus.task}
          </Text>
        ),
        trailing: session.paused ? <Text color="secondary">Paused</Text> : <DateText date={end} format="timer" monospaced />,
        bottom: <ProgressBar start={start} end={end} color={color} />,
      },
    }
  },
})
