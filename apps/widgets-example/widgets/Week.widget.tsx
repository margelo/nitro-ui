/** @jsxImportSource nitro-ui-widgets */
import { Chart, Column, defineWidget, Divider, Gauge, ProgressBar, Row, Spacer, Text } from 'nitro-ui-widgets'

interface Week {
  /** Focused hours per weekday. */
  days: { label: string; hours: number }[]
  goal: number
  sprintStart: Date
  sprintEnd: Date
}

const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

function sampleWeek(): Week {
  const now = Date.now()
  return {
    days: labels.map((label, index) => ({ label: label, hours: 2 + ((index * 7) % 5) })),
    goal: 25,
    sprintStart: new Date(now - 3 * 86_400_000),
    sprintEnd: new Date(now + 4 * 86_400_000),
  }
}

function total(week: Week): number {
  return week.days.reduce((sum, day) => sum + day.hours, 0)
}

// Shows the views beyond text and stacks: a chart, a gauge, a self-advancing progress bar and a gradient.
// Its goal and colors are parameters, which users change with Edit Widget on iOS 17 and later.
const themes = {
  indigo: ['#4F46E5', '#7C3AED'],
  forest: ['#047857', '#0F766E'],
  sunset: ['#EA580C', '#DB2777'],
} as const

export default defineWidget({
  kind: 'week',
  displayName: { en: 'Focus week', de: 'Fokuswoche' },
  description: { en: 'Focused hours this week, and how far the sprint is.', de: 'Fokussierte Stunden dieser Woche und der Stand des Sprints.' },
  families: ['medium', 'accessoryCircular'],
  parameters: [
    { name: 'goal', title: { en: 'Weekly goal (hours)', de: 'Wochenziel (Stunden)' }, type: 'number', default: 25 },
    {
      name: 'theme',
      title: { en: 'Colors', de: 'Farben' },
      type: 'enum',
      default: 'indigo',
      options: [
        { value: 'indigo', title: 'Indigo' },
        { value: 'forest', title: { en: 'Forest', de: 'Wald' } },
        { value: 'sunset', title: { en: 'Sunset', de: 'Sonnenuntergang' } },
      ],
    },
  ],
  placeholder: sampleWeek(),
  timeline(context) {
    const week: Week = { ...sampleWeek(), goal: context.configuration.goal }
    return { entries: [{ date: new Date(), data: week }], refresh: new Date(Date.now() + 3_600_000) }
  },
  render(week, context) {
    const hours = total(week)
    if (context.family === 'accessoryCircular') {
      return <Gauge value={hours} total={week.goal} style="capacity" label={String(hours)} accentable />
    }
    return (
      <Row spacing={12} fillWidth fillHeight backgroundGradient={{ colors: themes[context.configuration.theme], direction: 'diagonal' }}>
        <Column alignment="start" spacing={4}>
          <Text variant="caption" weight="semibold" color="#FFFFFFCC">
            FOCUS
          </Text>
          <Text size={34} weight="bold" color="white" numericTransition>
            {hours}h
          </Text>
          <Text variant="caption" color="#FFFFFFCC">
            of {week.goal}h
          </Text>
          <Spacer />
          <Divider color="#FFFFFF55" />
          <ProgressBar start={week.sprintStart} end={week.sprintEnd} color="white" label="Sprint" />
        </Column>
        <Chart kind="bar" points={week.days.map((day) => ({ label: day.label, value: day.hours }))} color="white" fillWidth fillHeight />
      </Row>
    )
  },
})
