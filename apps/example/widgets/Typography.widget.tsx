/** @jsxImportSource nitro-ui-widgets */
import { Box, Column, DateText, defineWidget, Row, Spacer, Text } from 'nitro-ui-widgets'

interface TypographyData {
  step: number
  createdAt: number
  targetAt: number
}

const nowMs = Date.now()

export default defineWidget<TypographyData>({
  kind: 'example-typography',
  displayName: { en: 'Typography & Layout', de: 'Typografie & Layout' },
  description: {
    en: 'Tests text styles, custom fonts, dates, layout stacks, and view modifiers.',
    de: 'Testet Textstile, eigene Schriften, Daten, Stacks und Modifikatoren.',
  },
  families: ['small', 'medium', 'large'],
  background: '#111827',
  placeholder: {
    step: 1,
    createdAt: nowMs,
    targetAt: nowMs + 15 * 60_000,
  },
  timeline() {
    const start = Date.now()
    const entries = [0, 1, 2].map((index) => ({
      date: new Date(start + index * 2 * 60_000),
      url: `/widgets/typography/${index + 1}`,
      data: {
        step: index + 1,
        createdAt: start + index * 2 * 60_000,
        targetAt: start + (index + 1) * 10 * 60_000,
      },
    }))
    return {
      entries: entries,
      refresh: new Date(start + 6 * 60_000),
    }
  },
  render(data, context) {
    const target = new Date(data.targetAt)
    const created = new Date(data.createdAt)
    if (context.family === 'small') {
      return (
        <Column alignment="start" justify="top" spacing={6} fillWidth fillHeight>
          <Row alignment="center" fillWidth>
            <Text variant="caption" weight="bold" color="#60A5FA">
              TYPOGRAPHY
            </Text>
            <Spacer />
            <Text
              variant="caption"
              monospaced
              numericTransition
              color="#FFFFFF"
              background="#1D4ED8"
              cornerRadius={6}
              padding={3}
            >
              #{data.step}
            </Text>
          </Row>
          <Text fontFamily="Abel" size={22} color="#F9FAFB" maxLines={1}>
            Abel Custom
          </Text>
          <Text
            variant="footnote"
            weight="semibold"
            gradient={{ colors: ['#38BDF8', '#A855F7'], direction: 'horizontal' }}
            maxLines={1}
          >
            Gradient text
          </Text>
          <Text variant="caption" strikethrough color="#9CA3AF" maxLines={1}>
            Strikethrough line
          </Text>
          <Spacer />
          <Row alignment="center" spacing={4} fillWidth>
            <Text variant="caption" color="#9CA3AF">
              Timer
            </Text>
            <Spacer />
            <DateText date={target} format="timer" variant="caption" monospaced weight="semibold" color="#34D399" numericTransition />
          </Row>
        </Column>
      )
    }

    if (context.family === 'medium') {
      return (
        <Column alignment="start" justify="top" spacing={6} fillWidth fillHeight>
          <Row alignment="center" fillWidth>
            <Text
              variant="headline"
              gradient={{ colors: ['#38BDF8', '#818CF8', '#F472B6'], direction: 'horizontal' }}
            >
              Typography & Dates
            </Text>
            <Spacer />
            <Box
              alignment="center"
              background="#1F2937"
              border={{ color: '#60A5FA', width: 1 }}
              cornerRadius={8}
              padding={4}
            >
              <Text variant="caption" monospaced numericTransition color="#93C5FD">
                Entry {data.step}/3
              </Text>
            </Box>
          </Row>
          <Row alignment="center" spacing={10} fillWidth>
            <Column alignment="start" spacing={3} fillWidth>
              <Text fontFamily="Abel" size={18} color="#F9FAFB" maxLines={1}>
                Abel Custom Font
              </Text>
              <Text variant="subheadline" weight="heavy" color="#E5E7EB" maxLines={1}>
                Heavy subheadline
              </Text>
              <Text variant="caption" strikethrough opacity={0.75} color="#D1D5DB" maxLines={1}>
                Strikethrough + opacity
              </Text>
            </Column>
            <Column
              alignment="end"
              spacing={3}
              padding={6}
              background="#1F2937"
              cornerRadius={10}
              shadow={{ color: '#00000080', radius: 4, x: 0, y: 2 }}
            >
              <DateText date={target} format="timer" variant="callout" monospaced weight="bold" color="#34D399" numericTransition />
              <DateText date={target} format="relative" variant="caption" color="#93C5FD" />
              <DateText date={created} format="time" variant="caption" color="#9CA3AF" />
            </Column>
          </Row>
        </Column>
      )
    }

    return (
      <Column alignment="start" justify="top" spacing={8} fillWidth fillHeight>
        <Row alignment="center" fillWidth>
          <Text variant="title" weight="bold" gradient={{ colors: ['#38BDF8', '#C084FC'], direction: 'horizontal' }}>
            Typography & Layout
          </Text>
          <Spacer />
          <Text
            variant="caption"
            monospaced
            numericTransition
            color="#FFFFFF"
            background="#2563EB"
            cornerRadius={8}
            padding={5}
          >
            Step {data.step}/3
          </Text>
        </Row>

        <Column
          alignment="start"
          spacing={4}
          fillWidth
          padding={10}
          background="#1F2937"
          cornerRadius={12}
          border={{ color: '#374151', width: 1 }}
        >
          <Text fontFamily="Abel" size={22} color="#F9FAFB">
            Custom Font: Abel Regular
          </Text>
          <Row alignment="center" spacing={8} fillWidth>
            <Text variant="headline" weight="semibold" color="#E5E7EB">
              Headline
            </Text>
            <Text variant="body" weight="light" color="#D1D5DB">
              Body light
            </Text>
            <Text variant="footnote" strikethrough color="#9CA3AF">
              Struck
            </Text>
          </Row>
          <Text variant="caption" color="#9CA3AF" maxLines={1}>
            Single-line truncated preview text that clips cleanly when space runs out in large layouts.
          </Text>
        </Column>

        <Column
          alignment="start"
          spacing={4}
          fillWidth
          padding={10}
          background="#1F2937"
          cornerRadius={12}
        >
          <Text variant="caption" weight="bold" color="#60A5FA">
            DATE FORMATS
          </Text>
          <Row alignment="center" fillWidth>
            <Text variant="caption" color="#9CA3AF">
              Timer / Relative
            </Text>
            <Spacer />
            <DateText date={target} format="timer" variant="caption" monospaced weight="semibold" color="#34D399" numericTransition />
            <Text variant="caption" color="#6B7280">
              {' | '}
            </Text>
            <DateText date={target} format="relative" variant="caption" color="#93C5FD" />
          </Row>
          <Row alignment="center" fillWidth>
            <Text variant="caption" color="#9CA3AF">
              Time / Date / Offset
            </Text>
            <Spacer />
            <DateText date={created} format="time" variant="caption" color="#E5E7EB" />
            <Text variant="caption" color="#6B7280">
              {' | '}
            </Text>
            <DateText date={created} format="date" variant="caption" color="#E5E7EB" />
            <Text variant="caption" color="#6B7280">
              {' | '}
            </Text>
            <DateText date={target} format="offset" variant="caption" color="#FBBF24" />
          </Row>
        </Column>

        <Row alignment="center" justify="center" spacing={12} fillWidth>
          <Box
            alignment="topStart"
            width={88}
            height={44}
            padding={6}
            background="#312E81"
            cornerRadius={10}
            border={{ color: '#818CF8', width: 1.5 }}
            shadow={{ color: '#00000080', radius: 4, x: 0, y: 2 }}
          >
            <Text variant="caption" color="#E0E7FF">
              Box topStart
            </Text>
          </Box>
          <Box
            alignment="center"
            width={88}
            height={44}
            background="#064E3B"
            cornerRadius={10}
            rotation={-4}
            offset={{ x: 2, y: -2 }}
            opacity={0.9}
          >
            <Text variant="caption" color="#A7F3D0">
              Rotated -4
            </Text>
          </Box>
          <Box alignment="bottomEnd" width={88} height={44} padding={6} background="#7C2D12" cornerRadius={10}>
            <Text variant="caption" color="#FED7AA">
              bottomEnd
            </Text>
          </Box>
        </Row>
      </Column>
    )
  },
})
