/** @jsxImportSource nitro-ui-widgets */
import { Column, DateText, defineLiveActivity, Icon, ProgressBar, ProgressRing, Row, Spacer, Text } from 'nitro-ui-widgets'

export interface ExampleFocusAttributes {
  task: string
}

export interface ExampleFocusState {
  start: number
  end: number
  step: number
  totalSteps: number
  paused: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parse(json: { attributes: unknown; state: unknown }): { attributes: ExampleFocusAttributes; state: ExampleFocusState } {
  const { attributes, state } = json
  if (isRecord(attributes) === false || typeof attributes.task !== 'string') {
    throw new Error('Example focus attributes require a string task.')
  }
  if (
    isRecord(state) === false ||
    typeof state.start !== 'number' ||
    typeof state.end !== 'number' ||
    typeof state.step !== 'number' ||
    typeof state.totalSteps !== 'number' ||
    typeof state.paused !== 'boolean'
  ) {
    throw new Error('Example focus state requires start, end, step, totalSteps, and paused.')
  }
  return {
    attributes: { task: attributes.task },
    state: {
      start: state.start,
      end: state.end,
      step: state.step,
      totalSteps: state.totalSteps,
      paused: state.paused,
    },
  }
}

export default defineLiveActivity({
  kind: 'example-focus',
  parse: parse,
  render(attributes, state, context) {
    const start = new Date(state.start)
    const end = new Date(state.end)
    let color: 'secondary' | 'indigo' | 'orange'
    if (context.isStale) {
      color = 'orange'
    } else if (state.paused) {
      color = 'secondary'
    } else {
      color = 'indigo'
    }
    const symbol = state.paused ? 'pause.circle.fill' : 'timer'
    const icon = <Icon image={{ sfSymbol: symbol }} color={color} />

    let statusBadge: string
    if (context.isStale) {
      statusBadge = 'Stale'
    } else if (state.paused) {
      statusBadge = 'Paused'
    } else {
      statusBadge = `Step ${state.step}/${state.totalSteps}`
    }

    return {
      url: '/widgets/activity',
      keylineTint: color,
      background: '#111827',
      lockScreen: (
        <Column alignment="start" spacing={8} padding={16}>
          <Row alignment="center" spacing={6}>
            {icon}
            <Text variant="headline" color="#F9FAFB" maxLines={1}>
              {attributes.task}
            </Text>
            <Spacer />
            {state.paused || context.isStale ? (
              <Text variant="footnote" color="#9CA3AF">
                {statusBadge}
              </Text>
            ) : (
              <DateText date={end} format="timer" monospaced weight="semibold" color="#34D399" numericTransition />
            )}
          </Row>
          <ProgressBar start={start} end={end} color={color} />
          <Row alignment="center">
            <Text variant="caption" color="#9CA3AF">
              Step {state.step} of {state.totalSteps}
            </Text>
            <Spacer />
            <ProgressBar value={state.step} total={Math.max(1, state.totalSteps)} color="#38BDF8" width={88} />
          </Row>
        </Column>
      ),
      compact: {
        leading: icon,
        trailing:
          state.paused || context.isStale ? (
            <Text variant="caption" color="#9CA3AF">
              {statusBadge}
            </Text>
          ) : (
            <DateText date={end} format="timer" monospaced width={44} color="#34D399" />
          ),
      },
      minimal: <ProgressRing value={state.step} total={Math.max(1, state.totalSteps)} color={color} />,
      expanded: {
        leading: icon,
        center: (
          <Text variant="headline" color="#F9FAFB" maxLines={1}>
            {attributes.task}
          </Text>
        ),
        trailing:
          state.paused || context.isStale ? (
            <Text variant="caption" color="#9CA3AF">
              {statusBadge}
            </Text>
          ) : (
            <DateText date={end} format="timer" monospaced color="#34D399" />
          ),
        bottom: (
          <Column alignment="start" spacing={4} fillWidth>
            <ProgressBar start={start} end={end} color={color} fillWidth />
            <Text variant="caption" color="#9CA3AF">
              Step {state.step}/{state.totalSteps}
            </Text>
          </Column>
        ),
      },
    }
  },
})
