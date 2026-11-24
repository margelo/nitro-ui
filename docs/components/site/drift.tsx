'use client'

import { useEffect, useRef } from 'react'
import styles from './site.module.css'

/** One dot per this many CSS pixels. */
const DOT = 3
/** How long the dots take to ease in or out, in milliseconds. */
const DURATION = 450
/** How dense the dust gets at its thickest, 0 to 1. */
const DENSITY = 0.36

/** A cell's random value, 0 to 1, the same every frame. */
function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

/** How dense the dust is at a cell: thickest along the bottom, thinning to an uneven height per column. */
function dustAt(x: number, y: number, rows: number, time: number) {
  const height = 0.5 + noise(x, 0) * 0.4 + Math.sin(time * 2 + x * 0.35) * 0.15
  const fromBottom = (rows - 1 - y) / rows
  return 1 - Math.max(0, Math.min(1, fromBottom / height))
}

/** The cells a button's label and icons cover, so the dust can keep clear of them. */
interface Zone {
  left: number
  right: number
  top: number
  bottom: number
}

function labelZone(button: HTMLElement, canvas: HTMLCanvasElement): Zone | null {
  const origin = canvas.getBoundingClientRect()
  const rects: DOMRect[] = []
  for (const node of button.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      const range = document.createRange()
      range.selectNodeContents(node)
      rects.push(range.getBoundingClientRect())
    } else if (node instanceof Element && node !== canvas && node.getBoundingClientRect().width > 0) {
      rects.push(node.getBoundingClientRect())
    }
  }
  if (rects.length === 0) return null
  return {
    left: Math.floor((Math.min(...rects.map((r) => r.left)) - origin.left) / DOT),
    right: Math.floor((Math.max(...rects.map((r) => r.right)) - origin.left) / DOT),
    top: Math.floor((Math.min(...rects.map((r) => r.top)) - origin.top) / DOT),
    bottom: Math.floor((Math.max(...rects.map((r) => r.bottom)) - origin.top) / DOT),
  }
}

/** None on the label, half in the dot around it, all of it beyond. */
function clearance(x: number, y: number, zone: Zone | null) {
  if (!zone) return 1
  const dx = Math.max(zone.left - x, x - zone.right, 0)
  const dy = Math.max(zone.top + 1 - y, y - (zone.bottom - 1), 0)
  const distance = Math.max(dx, dy)
  if (distance === 0) return 0
  return distance === 1 ? 0.5 : 1
}

/**
 * Hover dust for a site button, after the performance-saas site's Drift: on
 * hover or keyboard focus, sparse accent dots drift up from its bottom edge,
 * keeping clear of the label, and ease away when the pointer leaves. Put it
 * first inside the button. It animates only while it shows, and not at all
 * with reduced motion.
 */
export function Drift() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const button = canvas?.parentElement
    if (!canvas || !button) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const target = { value: 0 }
    const state = { progress: 0, frame: 0, last: 0, zone: labelZone(button, canvas) }

    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect()
      const cols = Math.ceil(width / DOT)
      const rows = Math.ceil(height / DOT)
      canvas.width = cols
      canvas.height = rows
      const context = canvas.getContext('2d')
      const t = 1 - (1 - state.progress) ** 3
      if (!context || t === 0) return
      context.fillStyle = getComputedStyle(button).getPropertyValue('--accent')
      const time = performance.now() / 1000
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (t * DENSITY * dustAt(x, y, rows, time) * clearance(x, y, state.zone) > noise(x, y)) context.fillRect(x, y, 1, 1)
        }
      }
    }

    const step = (now: number) => {
      const delta = (now - state.last) / DURATION
      state.last = now
      state.progress =
        target.value > state.progress
          ? Math.min(target.value, state.progress + delta)
          : Math.max(target.value, state.progress - delta)
      draw()
      state.frame = state.progress > 0 || target.value > 0 ? requestAnimationFrame(step) : 0
    }

    const hover = (on: boolean) => () => {
      target.value = on ? 1 : 0
      if (on) state.zone = labelZone(button, canvas)
      if (!state.frame) {
        state.last = performance.now()
        state.frame = requestAnimationFrame(step)
      }
    }
    const enter = hover(true)
    const leave = hover(false)
    button.addEventListener('pointerenter', enter)
    button.addEventListener('pointerleave', leave)
    button.addEventListener('focusin', enter)
    button.addEventListener('focusout', leave)
    return () => {
      cancelAnimationFrame(state.frame)
      button.removeEventListener('pointerenter', enter)
      button.removeEventListener('pointerleave', leave)
      button.removeEventListener('focusin', enter)
      button.removeEventListener('focusout', leave)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className={styles.drift} />
}
