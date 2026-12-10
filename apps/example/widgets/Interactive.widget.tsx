/** @jsxImportSource nitro-ui-widgets */
import { Platform } from 'nitro-ui-core'
import { Button, Column, defineWidget, Divider, Icon, Link, List, Row, Spacer, Text, Toggle, Widgets, type IconProps } from 'nitro-ui-widgets'
import { readInteractiveState, writeInteractiveState, writeMMKVCounter, type InteractiveState } from './state'

const plusSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'plus.circle.fill' },
  android: { materialSymbol: 'add_circle' },
})

const resetSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'arrow.counterclockwise' },
  android: { materialSymbol: 'refresh' },
})

const linkSymbol: IconProps['image'] = Platform.select({
  ios: { sfSymbol: 'arrow.up.right.square' },
  android: { materialSymbol: 'open_in_new' },
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readStep(payload: unknown): number {
  if (isRecord(payload) && typeof payload.step === 'number' && Number.isFinite(payload.step)) {
    return Math.trunc(payload.step)
  }
  return 1
}

export default defineWidget<InteractiveState>({
  kind: 'example-interactive',
  displayName: { en: 'Interactive & Links', de: 'Interaktiv & Links' },
  description: {
    en: 'Tests buttons, toggles, shared App Group data, MMKV storage, and deep links.',
    de: 'Testet Buttons, Schalter, App-Group-Daten, MMKV-Speicher und Deep Links.',
  },
  families: ['small', 'medium', 'large'],
  background: '#1E1B4B',
  placeholder: {
    count: 3,
    enabled: true,
    note: 'Tap a button or toggle',
    mmkvCount: 1,
  },
  timeline() {
    const state = readInteractiveState()
    return {
      entries: [
        {
          date: new Date(),
          url: `/widgets/interactive?count=${state.count}`,
          data: state,
        },
      ],
      refresh: 'never',
    }
  },
  actions: {
    increment({ payload }) {
      const step = readStep(payload)
      const current = readInteractiveState()
      writeInteractiveState({
        count: current.count + step,
        enabled: current.enabled,
        note: `Incremented by ${step}`,
      })
    },
    bumpMmkv() {
      const current = readInteractiveState()
      const next = writeMMKVCounter(current.mmkvCount + 1)
      writeInteractiveState({
        count: current.count,
        enabled: current.enabled,
        note: `MMKV -> ${next}`,
      })
    },
    toggleEnabled({ value }) {
      const current = readInteractiveState()
      const next = value === undefined ? current.enabled === false : value
      writeInteractiveState({
        count: current.count,
        enabled: next,
        note: next ? 'Toggle ON' : 'Toggle OFF',
      })
    },
    reset() {
      writeMMKVCounter(0)
      writeInteractiveState({
        count: 0,
        enabled: false,
        note: 'Reset state',
      })
      Widgets.reloadTimelines('example-interactive')
    },
  },
  render(data, context) {
    if (context.family === 'small') {
      return (
        <Column alignment="start" spacing={6} fillWidth fillHeight>
          <Row alignment="center" fillWidth>
            <Text variant="caption" weight="bold" color="#A5B4FC">
              INTERACTIVE
            </Text>
            <Spacer />
            <Text variant="caption" monospaced numericTransition color="#34D399">
              {data.count}
            </Text>
          </Row>
          <Text variant="caption" color="#C7D2FE" maxLines={1}>
            MMKV: {data.mmkvCount}
          </Text>
          <Spacer />
          <Row alignment="center" spacing={6} fillWidth>
            <Button
              action="increment"
              payload={{ step: 1 }}
              padding={6}
              background="#4338CA"
              cornerRadius={8}
              fillWidth
            >
              <Row alignment="center" justify="center" spacing={4}>
                <Icon image={plusSymbol} size={13} color="#FFFFFF" />
                <Text variant="caption" weight="semibold" color="#FFFFFF">
                  +1
                </Text>
              </Row>
            </Button>
            <Toggle
              action="toggleEnabled"
              payload={{ source: 'small' }}
              isOn={data.enabled}
              padding={6}
              background={data.enabled ? '#059669' : '#312E81'}
              cornerRadius={8}
            >
              <Text variant="caption" weight="semibold" color="#FFFFFF">
                {data.enabled ? 'ON' : 'OFF'}
              </Text>
            </Toggle>
          </Row>
        </Column>
      )
    }

    if (context.family === 'medium') {
      return (
        <Column alignment="start" spacing={8} fillWidth fillHeight>
          <Row alignment="center" spacing={8} fillWidth>
            <Text variant="headline" color="#EEF2FF">
              Actions & Deep Links
            </Text>
            <Spacer />
            <Text variant="caption" monospaced numericTransition color="#34D399">
              Data {data.count} / MMKV {data.mmkvCount}
            </Text>
          </Row>
          <Row alignment="center" spacing={6} fillWidth>
            <Button action="increment" payload={{ step: 1 }} padding={7} background="#4F46E5" cornerRadius={8}>
              <Row alignment="center" spacing={4}>
                <Icon image={plusSymbol} size={13} color="#FFFFFF" />
                <Text variant="caption" weight="semibold" color="#FFFFFF">
                  +1
                </Text>
              </Row>
            </Button>
            <Button action="bumpMmkv" payload={{ store: 'mmkv' }} padding={7} background="#0284C7" cornerRadius={8}>
              <Text variant="caption" weight="semibold" color="#FFFFFF">
                MMKV +1
              </Text>
            </Button>
            <Toggle
              action="toggleEnabled"
              payload={{ source: 'medium' }}
              isOn={data.enabled}
              padding={7}
              background={data.enabled ? '#059669' : '#312E81'}
              cornerRadius={8}
            >
              <Text variant="caption" weight="semibold" color="#FFFFFF">
                {data.enabled ? 'Enabled' : 'Disabled'}
              </Text>
            </Toggle>
            <Button action="reset" padding={7} background="#312E81" cornerRadius={8}>
              <Icon image={resetSymbol} size={13} color="#E0E7FF" />
            </Button>
          </Row>
          <Row alignment="center" spacing={8} fillWidth>
            <Link url="/widgets/link/alpha" padding={5} background="#312E81" cornerRadius={8} fillWidth>
              <Row alignment="center" justify="center" spacing={4}>
                <Icon image={linkSymbol} size={12} color="#A5B4FC" />
                <Text variant="caption" color="#E0E7FF">
                  Link Alpha
                </Text>
              </Row>
            </Link>
            <Link url="/widgets/link/beta" padding={5} background="#312E81" cornerRadius={8} fillWidth>
              <Row alignment="center" justify="center" spacing={4}>
                <Icon image={linkSymbol} size={12} color="#A5B4FC" />
                <Text variant="caption" color="#E0E7FF">
                  Link Beta
                </Text>
              </Row>
            </Link>
          </Row>
        </Column>
      )
    }

    return (
      <Column alignment="start" spacing={10} fillWidth fillHeight>
        <Row alignment="center" fillWidth>
          <Text variant="title" weight="bold" color="#EEF2FF">
            Interactive & Storage
          </Text>
          <Spacer />
          <Text variant="caption" color="#A5B4FC" maxLines={1}>
            {data.note}
          </Text>
        </Row>

        <Row alignment="center" spacing={10} fillWidth>
          <Column alignment="start" spacing={2} padding={10} background="#312E81" cornerRadius={10} fillWidth>
            <Text variant="caption" color="#A5B4FC">
              App Group Data
            </Text>
            <Text variant="title" weight="bold" monospaced numericTransition color="#FFFFFF">
              {data.count}
            </Text>
          </Column>
          <Column alignment="start" spacing={2} padding={10} background="#1E3A8A" cornerRadius={10} fillWidth>
            <Text variant="caption" color="#93C5FD">
              Shared MMKV
            </Text>
            <Text variant="title" weight="bold" monospaced numericTransition color="#FFFFFF">
              {data.mmkvCount}
            </Text>
          </Column>
        </Row>

        <Row alignment="center" spacing={8} fillWidth>
          <Button action="increment" payload={{ step: 1 }} padding={9} background="#4F46E5" cornerRadius={10} fillWidth>
            <Text variant="footnote" weight="semibold" color="#FFFFFF">
              +1 Data
            </Text>
          </Button>
          <Button action="increment" payload={{ step: 5 }} padding={9} background="#6366F1" cornerRadius={10} fillWidth>
            <Text variant="footnote" weight="semibold" color="#FFFFFF">
              +5 Data
            </Text>
          </Button>
          <Button action="bumpMmkv" payload={{ store: 'mmkv' }} padding={9} background="#0284C7" cornerRadius={10} fillWidth>
            <Text variant="footnote" weight="semibold" color="#FFFFFF">
              +1 MMKV
            </Text>
          </Button>
        </Row>

        <Row alignment="center" spacing={8} fillWidth>
          <Toggle
            action="toggleEnabled"
            payload={{ source: 'large' }}
            isOn={data.enabled}
            style="checkbox"
            padding={9}
            background={data.enabled ? '#059669' : '#312E81'}
            cornerRadius={10}
            fillWidth
          >
            <Text variant="footnote" weight="semibold" color="#FFFFFF">
              {data.enabled ? 'Feature Toggle: ON' : 'Feature Toggle: OFF'}
            </Text>
          </Toggle>
          <Button action="reset" padding={9} background="#4C1D95" cornerRadius={10}>
            <Row alignment="center" spacing={4}>
              <Icon image={resetSymbol} size={14} color="#FFFFFF" />
              <Text variant="footnote" weight="semibold" color="#FFFFFF">
                Reset
              </Text>
            </Row>
          </Button>
        </Row>

        <List spacing={4} fillWidth>
          <Text variant="caption" color="#C7D2FE">
            1. Tap +1 Data or +5 Data to update App Group state
          </Text>
          <Text variant="caption" color="#C7D2FE">
            2. Toggle checkbox/switch state directly from Home Screen
          </Text>
          <Text variant="caption" color="#C7D2FE">
            3. Scrollable List renders as LazyColumn on Android
          </Text>
        </List>

        <Divider color="#3730A3" />

        <Row alignment="center" spacing={8} fillWidth>
          <Link url="/widgets/link/alpha" padding={8} background="#312E81" cornerRadius={10} fillWidth>
            <Row alignment="center" justify="center" spacing={4}>
              <Icon image={linkSymbol} size={13} color="#A5B4FC" />
              <Text variant="footnote" color="#EEF2FF">
                Open /link/alpha
              </Text>
            </Row>
          </Link>
          <Link url="/widgets/link/beta" padding={8} background="#312E81" cornerRadius={10} fillWidth>
            <Row alignment="center" justify="center" spacing={4}>
              <Icon image={linkSymbol} size={13} color="#A5B4FC" />
              <Text variant="footnote" color="#EEF2FF">
                Open /link/beta
              </Text>
            </Row>
          </Link>
        </Row>
      </Column>
    )
  },
})
