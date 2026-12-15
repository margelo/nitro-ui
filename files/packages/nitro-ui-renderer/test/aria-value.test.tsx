import { expect, test } from 'bun:test'
import { created, mount, Text } from './listHarness'
const { View } = await import('../src/components/View')

function byLabel(label: string) {
  const view = created.find(candidate => candidate.ariaLabel === label)
  if (view === undefined) throw new Error(`no native view labelled ${label}; kinds: ${created.map(v => v.kind).join(',')}`)
  return view
}
function values(view: ReturnType<typeof byLabel>) {
  return [view.ariaValueMin, view.ariaValueMax, view.ariaValueNow, view.ariaValueText]
}

test('View aria-value props reach the native view, update and clear when removed', () => {
  const app = mount()
  app.render(<View accessible aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={40} aria-valuetext="40 percent" />)
  const view = byLabel('Progress')
  expect(values(view)).toEqual([0, 100, 40, '40 percent'])
  app.render(<View accessible aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} />)
  expect(byLabel('Progress')).toBe(view)
  expect(values(view)).toEqual([0, 100, 0, undefined])
  app.render(<View accessible aria-label="Progress" />)
  expect(byLabel('Progress')).toBe(view)
  expect(values(view)).toEqual([undefined, undefined, undefined, undefined])
  app.unmount()
})

test('Text aria-value props as in the Animations example', () => {
  const app = mount()
  const render = (duration: number, withText: boolean) => app.render(
    <Text aria-label="Timing duration" aria-valuemin={0.2} aria-valuemax={2} aria-valuenow={duration} aria-valuetext={withText ? `${duration.toFixed(1)} seconds` : undefined}>
      {`${duration.toFixed(1)} s`}
    </Text>,
  )
  render(0.6, true)
  const label = byLabel('Timing duration')
  expect(label.kind).toBe('text')
  expect(values(label)).toEqual([0.2, 2, 0.6, '0.6 seconds'])
  render(0.8, false)
  expect(byLabel('Timing duration')).toBe(label)
  expect(values(label)).toEqual([0.2, 2, 0.8, undefined])
  expect(label.text).toBe('0.8 s')
  app.unmount()
})
