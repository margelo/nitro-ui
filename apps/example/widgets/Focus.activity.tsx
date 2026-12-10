/** @jsxImportSource nitro-ui-widgets */
import { Platform } from 'nitro-ui-core'
import { Button, Column, DateText, defineLiveActivity, Icon, ProgressBar, ProgressRing, Row, Spacer, Text, type IconProps } from 'nitro-ui-widgets'
import { readInteractiveState, writeInteractiveState } from './state'

const pauseSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'pause.circle.fill' },
  android: { materialSymbol: 'pause_circle' },
})

const timerSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'timer' },
  android: { materialSymbol: 'timer' },
})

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
  actions: {
    toggleFocusNote() {
      const current = readInteractiveState()
      writeInteractiveState({
        count: current.count + 1,
        enabled: current.enabled,
        note: 'Tapped Live Activity button',
      })
    },
  },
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
    const symbol = state.paused ? pauseSymbol : timerSymbol
    const icon = <Icon image={symbol} color={color} />

    let statusBadge: string
    if (context.isStale) {
      statusBadge = 'Stale'
    } else if (state.paused) {
      statusBadge = 'Paused'
    } else {
      statusBadge = `Step ${state.step}/${state.totalSteps}`
    }

    const isSmall = context.family === 'small'
    const foregroundColor = context.isLuminanceReduced ? '#CBD5E1' : '#F9FAFB'

    return {
      url: '/widgets/activity',
      keylineTint: color,
      background: '#111827',
      systemActionForegroundColor: '#38BDF8',
      lockScreen: isSmall ? (
        <Row alignment="center" spacing={6} padding={8}>
          {icon}
          <Column alignment="start" spacing={2}>
            <Text variant="caption" weight="semibold" color={foregroundColor} maxLines={1}>
              {attributes.task}
            </Text>
            <Text variant="caption" color="#9CA3AF">
              {statusBadge}
            </Text>
          </Column>
        </Row>
      ) : (
        <Column alignment="start" spacing={8} padding={16}>
          <Row alignment="center" spacing={6}>
            {icon}
            <Text variant="headline" color={foregroundColor} maxLines={1}>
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
          <Row alignment="center" spacing={8}>
            <Text variant="caption" color="#9CA3AF">
              Step {state.step} of {state.totalSteps}
            </Text>
            <Spacer />
            <ProgressBar value={state.step} total={Math.max(1, state.totalSteps)} color="#38BDF8" width={72} />
            <Button action="toggleFocusNote" payload={{ step: state.step }} padding={5} background="#312E81" cornerRadius={8}>
              <Text variant="caption" weight="semibold" color="#FFFFFF">
                Log
              </Text>
            </Button>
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
