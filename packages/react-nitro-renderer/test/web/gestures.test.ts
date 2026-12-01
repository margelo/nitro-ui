import './dom'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { GestureRecognizerState } from '../../src/specs/Gestures/GestureRecognizerState'
import { LongPressGestureRecognizer, PanGestureRecognizer, TapGestureRecognizer } from '../../src/web/gestures/recognizers'
import { ContainerView } from '../../src/web/hybrids/views'

let parent: ContainerView
let child: ContainerView

beforeEach(() => {
  parent = new ContainerView()
  child = new ContainerView()
  parent.element.append(child.element)
  document.body.append(parent.element)
  for (const view of [parent, child]) {
    view.element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100)
  }
})

afterEach(() => {
  parent.element.remove()
})

function pointer(type: string, target: Element, x: number, y: number, id = 1, time = performance.now()): void {
  const event = new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: id, pointerType: 'touch', button: 0 })
  Object.defineProperty(event, 'timeStamp', { value: time })
  target.dispatchEvent(event)
}

describe('tap', () => {
  test('recognizes a tap that ends inside the view', () => {
    const tap = new TapGestureRecognizer()
    const states: GestureRecognizerState[] = []
    tap.onTap = (recognizer) => states.push(recognizer.state)
    child.setGestureRecognizers([tap])
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointerup', child.element, 12, 11)
    expect(states).toEqual([GestureRecognizerState.Ended])
  })

  test('fails when the touch moves too far', () => {
    const tap = new TapGestureRecognizer()
    let taps = 0
    tap.onTap = () => taps++
    child.setGestureRecognizers([tap])
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointermove', child.element, 40, 10)
    pointer('pointerup', child.element, 40, 10)
    expect(taps).toBe(0)
  })

  test('requires the configured number of taps', () => {
    const doubleTap = new TapGestureRecognizer()
    doubleTap.numberOfTapsRequired = 2
    let taps = 0
    doubleTap.onTap = () => taps++
    child.setGestureRecognizers([doubleTap])
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointerup', child.element, 10, 10)
    expect(taps).toBe(0)
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointerup', child.element, 10, 10)
    expect(taps).toBe(1)
  })

  test('the innermost view wins over an ancestor', () => {
    const inner = new TapGestureRecognizer()
    const outer = new TapGestureRecognizer()
    const order: string[] = []
    inner.onTap = () => order.push('inner')
    outer.onTap = () => order.push('outer')
    child.setGestureRecognizers([inner])
    parent.setGestureRecognizers([outer])
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointerup', child.element, 10, 10)
    expect(order).toEqual(['inner'])
  })

  test('disabled recognizers and disposed recognizers do not fire', () => {
    const tap = new TapGestureRecognizer()
    let taps = 0
    tap.onTap = () => taps++
    tap.isEnabled = false
    child.setGestureRecognizers([tap])
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointerup', child.element, 10, 10)
    tap.isEnabled = true
    tap.dispose()
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointerup', child.element, 10, 10)
    expect(taps).toBe(0)
    expect(child.gestureRecognizerList.length).toBe(0)
    expect(() => child.setGestureRecognizers([tap])).toThrow()
  })
})

describe('long press', () => {
  test('begins immediately with no minimum duration, then changes and ends', () => {
    const press = new LongPressGestureRecognizer()
    press.minimumPressDuration = 0
    const states: GestureRecognizerState[] = []
    press.onLongPress = (recognizer) => states.push(recognizer.state)
    child.setGestureRecognizers([press])
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointermove', child.element, 60, 10)
    pointer('pointerup', child.element, 60, 10)
    expect(states).toEqual([GestureRecognizerState.Began, GestureRecognizerState.Changed, GestureRecognizerState.Ended])
  })

  test('begins after the minimum duration', async () => {
    const press = new LongPressGestureRecognizer()
    press.minimumPressDuration = 0.05
    const states: GestureRecognizerState[] = []
    press.onLongPress = (recognizer) => states.push(recognizer.state)
    child.setGestureRecognizers([press])
    pointer('pointerdown', child.element, 10, 10)
    expect(states).toEqual([])
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(states).toEqual([GestureRecognizerState.Began])
    pointer('pointercancel', child.element, 10, 10)
    expect(states).toEqual([GestureRecognizerState.Began, GestureRecognizerState.Cancelled])
  })

  test('fails if released or moved before it begins', async () => {
    const press = new LongPressGestureRecognizer()
    press.minimumPressDuration = 0.05
    let calls = 0
    press.onLongPress = () => calls++
    child.setGestureRecognizers([press])
    pointer('pointerdown', child.element, 10, 10)
    pointer('pointermove', child.element, 30, 10)
    await new Promise((resolve) => setTimeout(resolve, 80))
    pointer('pointerup', child.element, 30, 10)
    expect(calls).toBe(0)
  })

  test('keyboard activation begins on key down and ends on key up', () => {
    const press = new LongPressGestureRecognizer()
    const states: GestureRecognizerState[] = []
    press.onLongPress = (recognizer) => states.push(recognizer.state)
    child.setGestureRecognizers([press])
    child.element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    child.element.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }))
    expect(states).toEqual([GestureRecognizerState.Began, GestureRecognizerState.Ended])
  })
})

describe('pan', () => {
  test('begins after the slop and reports translation and velocity', () => {
    const pan = new PanGestureRecognizer()
    const events: { state: GestureRecognizerState; x: number; y: number }[] = []
    pan.onPan = (recognizer) => {
      const translation = recognizer.translation(child)
      events.push({ state: recognizer.state, x: translation.x, y: translation.y })
    }
    child.setGestureRecognizers([pan])
    const start = performance.now()
    pointer('pointerdown', child.element, 0, 0, 1, start)
    pointer('pointermove', child.element, 5, 0, 1, start + 10)
    expect(events).toEqual([])
    pointer('pointermove', child.element, 20, 5, 1, start + 20)
    pointer('pointermove', child.element, 40, 10, 1, start + 30)
    expect(pan.velocity(child).x).toBeGreaterThan(0)
    pointer('pointerup', child.element, 40, 10, 1, start + 40)
    expect(events.map((event) => event.state)).toEqual([GestureRecognizerState.Began, GestureRecognizerState.Changed, GestureRecognizerState.Ended])
    expect(events[0]).toEqual({ state: GestureRecognizerState.Began, x: 20, y: 5 })
    expect(events.at(-1)).toEqual({ state: GestureRecognizerState.Ended, x: 40, y: 10 })
  })

  test('a pan in an ancestor cancels a tap on its child', () => {
    const pan = new PanGestureRecognizer()
    const tap = new TapGestureRecognizer()
    let taps = 0
    let pans = 0
    tap.onTap = () => taps++
    pan.onPan = () => pans++
    child.setGestureRecognizers([tap])
    parent.setGestureRecognizers([pan])
    pointer('pointerdown', child.element, 0, 0)
    pointer('pointermove', child.element, 40, 0)
    pointer('pointerup', child.element, 40, 0)
    expect(taps).toBe(0)
    expect(pans).toBeGreaterThan(0)
  })

  test('lets the recognizer own panning so the browser does not scroll', () => {
    child.setGestureRecognizers([new PanGestureRecognizer()])
    expect(child.element.style.touchAction).toBe('none')
    child.setGestureRecognizers([new TapGestureRecognizer()])
    expect(child.element.style.touchAction).toBe('manipulation')
    child.setGestureRecognizers(undefined)
    expect(child.element.style.touchAction).toBe('')
    expect(child.element.getAttribute('role')).toBe(null)
  })
})

describe('touch ownership', () => {
  test('a finger on another view does not fail a tap in progress', () => {
    const other = new ContainerView()
    document.body.append(other.element)
    const tap = new TapGestureRecognizer()
    let taps = 0
    tap.onTap = () => taps++
    child.setGestureRecognizers([tap])
    other.setGestureRecognizers([new TapGestureRecognizer()])
    pointer('pointerdown', child.element, 10, 10, 1)
    pointer('pointerdown', other.element, 200, 200, 2)
    pointer('pointerup', other.element, 200, 200, 2)
    pointer('pointerup', child.element, 10, 10, 1)
    other.element.remove()
    expect(taps).toBe(1)
  })

  test('disabling a recognizer mid-gesture cancels it', () => {
    const pan = new PanGestureRecognizer()
    const states: GestureRecognizerState[] = []
    pan.onPan = (recognizer) => states.push(recognizer.state)
    child.setGestureRecognizers([pan])
    pointer('pointerdown', child.element, 0, 0)
    pointer('pointermove', child.element, 30, 0)
    pan.isEnabled = false
    pointer('pointermove', child.element, 60, 0)
    pointer('pointerup', child.element, 60, 0)
    expect(states).toEqual([GestureRecognizerState.Began, GestureRecognizerState.Cancelled])
  })

  test('keyboard activation leaves typing in form controls alone', () => {
    const input = document.createElement('input')
    document.body.append(input)
    const view = new ContainerView(input)
    let taps = 0
    const tap = new TapGestureRecognizer()
    tap.onTap = () => taps++
    view.setGestureRecognizers([tap])
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    input.dispatchEvent(space)
    expect(space.defaultPrevented).toBe(false)
    expect(input.getAttribute('role')).toBe(null)
    expect(taps).toBe(0)
    input.remove()
  })
})
