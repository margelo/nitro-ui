/** @jsxImportSource nitro-ui-widgets */
import { Chart, Column, defineWidget, Gauge, ProgressBar, ProgressRing, Row, Spacer, Text, type ChartPoint } from 'nitro-ui-widgets'

interface DataVizData {
  progress: number
  windowStart: number
  windowEnd: number
  barPoints: ReadonlyArray<ChartPoint>
  linePoints: ReadonlyArray<ChartPoint>
  areaPoints: ReadonlyArray<ChartPoint>
  pointPoints: ReadonlyArray<ChartPoint>
}

const sampleBarPoints: ReadonlyArray<ChartPoint> = [
  { label: 'Mon', value: 42 },
  { label: 'Tue', value: 68 },
  { label: 'Wed', value: 54 },
  { label: 'Thu', value: 86 },
  { label: 'Fri', value: 73 },
]

const sampleLinePoints: ReadonlyArray<ChartPoint> = [
  { label: '1', value: 18, series: 'iOS' },
  { label: '2', value: 34, series: 'iOS' },
  { label: '3', value: 29, series: 'iOS' },
  { label: '4', value: 52, series: 'iOS' },
  { label: '1', value: 12, series: 'Android' },
  { label: '2', value: 26, series: 'Android' },
  { label: '3', value: 38, series: 'Android' },
  { label: '4', value: 47, series: 'Android' },
]

const sampleAreaPoints: ReadonlyArray<ChartPoint> = [
  { label: 'Q1', value: 24 },
  { label: 'Q2', value: 41 },
  { label: 'Q3', value: 36 },
  { label: 'Q4', value: 64 },
]

const samplePointPoints: ReadonlyArray<ChartPoint> = [
  { label: 'A', value: 20 },
  { label: 'B', value: 48 },
  { label: 'C', value: 32 },
  { label: 'D', value: 60 },
]

const baseNow = Date.now()

export default defineWidget<DataVizData>({
  kind: 'example-dataviz',
  displayName: { en: 'Progress, Gauges & Charts', de: 'Fortschritt & Diagramme' },
  description: {
    en: 'Tests progress bars, rings, gauges, and bar, line, area, and point charts.',
    de: 'Testet Fortschrittsbalken, Ringe, Anzeigen und alle Diagrammtypen.',
  },
  families: ['small', 'medium', 'large'],
  background: '#0B1120',
  placeholder: {
    progress: 0.72,
    windowStart: baseNow,
    windowEnd: baseNow + 30 * 60_000,
    barPoints: sampleBarPoints,
    linePoints: sampleLinePoints,
    areaPoints: sampleAreaPoints,
    pointPoints: samplePointPoints,
  },
  timeline() {
    const start = Date.now()
    return {
      entries: [
        {
          date: new Date(start),
          url: '/widgets/dataviz',
          data: {
            progress: 0.72,
            windowStart: start - 5 * 60_000,
            windowEnd: start + 25 * 60_000,
            barPoints: sampleBarPoints,
            linePoints: sampleLinePoints,
            areaPoints: sampleAreaPoints,
            pointPoints: samplePointPoints,
          },
        },
      ],
      refresh: new Date(start + 15 * 60_000),
    }
  },
  render(data, context) {
    const start = new Date(data.windowStart)
    const end = new Date(data.windowEnd)

    if (context.family === 'small') {
      return (
        <Column alignment="start" spacing={6} fillWidth fillHeight>
          <Row alignment="center" fillWidth>
            <Text variant="caption" weight="bold" color="#38BDF8">
              DATA VIZ
            </Text>
            <Spacer />
            <Gauge value={data.progress} total={1} style="capacity" color="#34D399" label="72%" width={38} height={38} />
          </Row>
          <ProgressBar value={data.progress} total={1} color="#818CF8" fillWidth />
          <Chart kind="bar" points={data.barPoints} color="#38BDF8" fillWidth height={52} />
        </Column>
      )
    }

    if (context.family === 'medium') {
      return (
        <Column alignment="start" spacing={6} fillWidth fillHeight>
          <Row alignment="center" spacing={8} fillWidth>
            <Text variant="headline" color="#F8FAFC">
              Progress & Charts
            </Text>
            <Spacer />
            <ProgressRing value={data.progress} total={1} color="#F472B6" width={24} height={24} />
            <Gauge value={72} total={100} style="circular" color="#34D399" label="72" width={36} height={36} />
          </Row>
          <Row alignment="center" spacing={8} fillWidth>
            <Column alignment="start" spacing={4} fillWidth>
              <Text variant="caption" color="#94A3B8">
                Static + Live Progress
              </Text>
              <ProgressBar value={data.progress} total={1} color="#38BDF8" fillWidth />
              <ProgressBar start={start} end={end} color="#A855F7" fillWidth />
              <Gauge value={72} total={100} style="linear" color="#F59E0B" label="Goal" fillWidth />
            </Column>
            <Chart kind="line" points={data.linePoints} showAxes fillWidth height={76} />
          </Row>
        </Column>
      )
    }

    return (
      <Column alignment="start" spacing={8} fillWidth fillHeight>
        <Row alignment="center" spacing={8} fillWidth>
          <Text variant="title" weight="bold" color="#F8FAFC">
            Data Visualization
          </Text>
          <Spacer />
          <ProgressRing value={data.progress} total={1} color="#38BDF8" width={26} height={26} />
          <ProgressRing start={start} end={end} color="#F472B6" width={26} height={26} />
        </Row>

        <Row alignment="center" spacing={10} fillWidth>
          <Gauge value={72} total={100} style="circular" color="#34D399" label="72%" width={48} height={48} />
          <Gauge value={72} total={100} style="capacity" color="#38BDF8" label="72" width={48} height={48} />
          <Column alignment="start" spacing={4} fillWidth>
            <ProgressBar value={data.progress} total={1} color="#818CF8" fillWidth />
            <ProgressBar start={start} end={end} color="#F472B6" fillWidth />
            <Gauge value={72} total={100} style="linear" color="#F59E0B" fillWidth />
          </Column>
        </Row>

        <Row alignment="center" spacing={8} fillWidth>
          <Column alignment="start" spacing={2} fillWidth>
            <Text variant="caption" color="#94A3B8">
              Bar
            </Text>
            <Chart kind="bar" points={data.barPoints} color="#38BDF8" showAxes fillWidth height={70} />
          </Column>
          <Column alignment="start" spacing={2} fillWidth>
            <Text variant="caption" color="#94A3B8">
              Multi-series Line
            </Text>
            <Chart kind="line" points={data.linePoints} showAxes fillWidth height={70} />
          </Column>
        </Row>

        <Row alignment="center" spacing={8} fillWidth>
          <Column alignment="start" spacing={2} fillWidth>
            <Text variant="caption" color="#94A3B8">
              Area
            </Text>
            <Chart kind="area" points={data.areaPoints} color="#34D399" fillWidth height={64} />
          </Column>
          <Column alignment="start" spacing={2} fillWidth>
            <Text variant="caption" color="#94A3B8">
              Point
            </Text>
            <Chart kind="point" points={data.pointPoints} color="#F59E0B" fillWidth height={64} />
          </Column>
        </Row>
      </Column>
    )
  },
})
