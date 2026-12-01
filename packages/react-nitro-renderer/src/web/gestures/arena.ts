import { viewForElement } from '../hybrids/registry'
import type { GestureSession, PointerSample, WebGestureRecognizer } from './GestureRecognizer'

/** The touches one recognizer receives: those that started on its view or a subview, like UIKit. */
class Participation implements GestureSession {
  readonly pointers = new Map<number, PointerSample>()
  readonly startPointers = new Map<number, PointerSample>()
  readonly #arena: Arena
  readonly recognizer: WebGestureRecognizer

  constructor(arena: Arena, recognizer: WebGestureRecognizer) {
    this.#arena = arena
    this.recognizer = recognizer
  }

  claim(recognizer: WebGestureRecognizer): boolean {
    return this.#arena.claim(this, recognizer)
  }

  capture(recognizer: WebGestureRecognizer): void {
    const element = recognizer.view?.element
    if (element === undefined || element.isConnected === false) return
    for (const id of this.pointers.keys()) {
      try {
        element.setPointerCapture(id)
      } catch {
        // The pointer may already be released.
      }
    }
  }

  get isCurrent(): boolean {
    return this.recognizer.session === this && this.recognizer.isActive
  }
}

/** Recognizers that share a touch compete: the first to recognize prevents the others, like UIKit's default. */
class Arena {
  readonly participations = new Map<WebGestureRecognizer, Participation>()
  readonly #owners = new Map<number, WebGestureRecognizer>()

  join(recognizer: WebGestureRecognizer): Participation {
    const existing = this.participations.get(recognizer)
    if (existing !== undefined && recognizer.session === existing) return existing
    const participation = new Participation(this, recognizer)
    this.participations.set(recognizer, participation)
    return participation
  }

  claim(participation: Participation, recognizer: WebGestureRecognizer): boolean {
    for (const id of participation.pointers.keys()) {
      const owner = this.#owners.get(id)
      if (owner !== undefined && owner !== recognizer) return false
    }
    for (const id of participation.pointers.keys()) this.#owners.set(id, recognizer)
    for (const other of this.participations.values()) {
      if (other === participation) continue
      const shares = [...other.pointers.keys()].some((id) => participation.pointers.has(id))
      if (shares && other.recognizer.session === other) other.recognizer.preempt()
    }
    return true
  }

  containing(id: number): Participation[] {
    return [...this.participations.values()].filter((participation) => participation.pointers.has(id))
  }

  release(id: number): void {
    this.#owners.delete(id)
  }

  finish(participation: Participation): void {
    this.participations.delete(participation.recognizer)
    if (participation.recognizer.session === participation) participation.recognizer.finish()
  }
}

const arena = new Arena()
let installed = false

function sample(event: PointerEvent): PointerSample {
  return { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp }
}

function recognizersAt(target: EventTarget | null): WebGestureRecognizer[] {
  const recognizers: WebGestureRecognizer[] = []
  let node = target instanceof Element ? target : null
  while (node !== null) {
    const view = viewForElement(node)
    if (view !== undefined) {
      for (const recognizer of view.gestureRecognizerList) {
        if (recognizer.isEnabled) recognizers.push(recognizer)
      }
    }
    node = node.parentElement
  }
  return recognizers
}

function contains(element: Element | undefined, pointer: PointerSample): boolean {
  if (element === undefined || element.isConnected === false) return false
  const rect = element.getBoundingClientRect()
  return pointer.x >= rect.left && pointer.x <= rect.right && pointer.y >= rect.top && pointer.y <= rect.bottom
}

function onPointerDown(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  const recognizers = recognizersAt(event.target)
  if (recognizers.length === 0) return
  const pointer = sample(event)
  const joined: Participation[] = []
  for (const recognizer of recognizers) {
    const participation = arena.join(recognizer)
    const isNew = recognizer.session !== participation
    participation.pointers.set(pointer.id, pointer)
    participation.startPointers.set(pointer.id, pointer)
    if (isNew) recognizer.begin(participation)
    joined.push(participation)
  }
  for (const participation of joined) {
    if (participation.isCurrent) participation.recognizer.pointerDown(pointer)
  }
}

function onPointerMove(event: PointerEvent): void {
  const pointer = sample(event)
  for (const participation of arena.containing(pointer.id)) {
    const previous = participation.pointers.get(pointer.id)
    if (previous === undefined || (previous.x === pointer.x && previous.y === pointer.y)) continue
    participation.pointers.set(pointer.id, pointer)
    if (participation.isCurrent) participation.recognizer.pointerMove(pointer, previous)
  }
}

function onPointerUp(event: PointerEvent): void {
  const pointer = sample(event)
  const participations = arena.containing(pointer.id)
  for (const participation of participations) {
    if (participation.isCurrent) participation.recognizer.pointerUp(pointer, contains(participation.recognizer.view?.element, pointer))
  }
  for (const participation of participations) {
    participation.pointers.delete(pointer.id)
    if (participation.pointers.size === 0) arena.finish(participation)
  }
  arena.release(pointer.id)
}

function onPointerCancel(event: PointerEvent): void {
  const participations = arena.containing(event.pointerId)
  for (const participation of participations) {
    if (participation.isCurrent) participation.recognizer.cancelled()
    arena.finish(participation)
  }
  arena.release(event.pointerId)
}

function isEditable(target: Element): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
}

function keyboardRecognizers(event: KeyboardEvent): WebGestureRecognizer[] {
  if (event.key !== 'Enter' && event.key !== ' ') return []
  const target = event.target
  if (target instanceof Element === false || isEditable(target)) return []
  const view = viewForElement(target)
  if (view === undefined || target.closest('[inert]') !== null || getComputedStyle(target).pointerEvents === 'none') return []
  return view.gestureRecognizerList.filter((recognizer) => recognizer.isEnabled && recognizer.activatesWithKeyboard)
}

function onKeyDown(event: KeyboardEvent): void {
  const recognizers = keyboardRecognizers(event)
  if (recognizers.length === 0) return
  event.preventDefault()
  if (event.repeat) return
  for (const recognizer of recognizers) recognizer.keyDown()
}

function onKeyUp(event: KeyboardEvent): void {
  const recognizers = keyboardRecognizers(event)
  if (recognizers.length === 0) return
  event.preventDefault()
  for (const recognizer of recognizers) recognizer.keyUp()
}

/** Starts listening for pointer and keyboard input once a gesture recognizer is attached. */
export function installGestureListeners(): void {
  if (installed) return
  installed = true
  const options = { capture: true }
  window.addEventListener('pointerdown', onPointerDown, options)
  window.addEventListener('pointermove', onPointerMove, options)
  window.addEventListener('pointerup', onPointerUp, options)
  window.addEventListener('pointercancel', onPointerCancel, options)
  window.addEventListener('keydown', onKeyDown, options)
  window.addEventListener('keyup', onKeyUp, options)
}
