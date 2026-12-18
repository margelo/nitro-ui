import { createRef } from 'react'
import { afterEach, beforeAll, cleanup, describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Text, View, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { BASE } from './testServer'

// iOS Text used to keep its point size when the user changed the Dynamic Type setting (#945).
// The test server changes the simulator's setting through simctl, so the app sees a real change.

type TextRef = ViewDefinitionMap['Text']['view']
type TextSize = 'original' | 'accessibility'

// The largest accessibility size scales body text about three times.
const minimumGrowth = 1.5

async function setTextSize(size: TextSize) {
  const response = await fetch(`${BASE}/text-size/${size}`, { method: 'POST' })
  if (!response.ok) throw new Error(`Could not set the text size to ${size}: ${await response.text()}`)
}

function heightOf(ref: { current: TextRef | null }) {
  return ref.current?.getFrame().height ?? 0
}

async function laidOutHeight(ref: { current: TextRef | null }) {
  await waitFor(() => expect(heightOf(ref)).toBeGreaterThan(0), { timeout: 3000 })
  return heightOf(ref)
}

async function expectGrown(ref: { current: TextRef | null }, baseline: number) {
  await waitFor(() => expect(heightOf(ref)).toBeGreaterThan(baseline * minimumGrowth), { timeout: 5000 })
}

describe('Text with Dynamic Type', () => {
  let originalHeight = 0

  beforeAll(async () => {
    const ref = createRef<TextRef>()
    await render(<View><Text ref={ref}>Dynamic Type</Text></View>)
    originalHeight = await laidOutHeight(ref)
    await cleanup()
  })

  // simctl returns before the app handles the change, and the next test measures its baseline at once,
  // so wait until a new Text is back at the original height.
  afterEach(async () => {
    await setTextSize('original')
    const ref = createRef<TextRef>()
    await render(<View><Text ref={ref}>Dynamic Type</Text></View>)
    await waitFor(() => expect(heightOf(ref)).toBeCloseTo(originalHeight, 0), { timeout: 5000 })
  })

  it('grows and shrinks when the setting changes while it is shown', async () => {
    const ref = createRef<TextRef>()
    await render(<View><Text ref={ref}>Dynamic Type</Text></View>)
    const baseline = await laidOutHeight(ref)

    await setTextSize('accessibility')
    await expectGrown(ref, baseline)

    await setTextSize('original')
    await waitFor(() => expect(heightOf(ref)).toBeCloseTo(baseline, 0), { timeout: 5000 })
  }, 15000)

  it('starts at the larger size when it mounts after the change', async () => {
    const shown = createRef<TextRef>()
    const view = await render(<View><Text ref={shown}>Dynamic Type</Text></View>)
    await setTextSize('accessibility')
    // Once the shown Text has grown, the app has the new setting.
    await expectGrown(shown, originalHeight)

    const mounted = createRef<TextRef>()
    await view.rerender(<View><Text ref={shown}>Dynamic Type</Text><Text key="mounted" ref={mounted}>Dynamic Type</Text></View>)
    await expectGrown(mounted, originalHeight)
  }, 15000)

  it('grows with the core-text renderer', async () => {
    const ref = createRef<TextRef>()
    await render(<View><Text ref={ref} iosRenderer="core-text" numberOfLines={1}>Dynamic Type</Text></View>)
    const baseline = await laidOutHeight(ref)

    await setTextSize('accessibility')
    await expectGrown(ref, baseline)
  }, 15000)
})
