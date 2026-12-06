import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

// Repro for margelo/nitro-ui#1204. UIKit can't run on Linux, so this checks the Swift source contract:
// every bitmap assigned to a tab bar item (direct image and ImageLoader result) must be fit into the
// icon slot first, instead of being assigned at its intrinsic size.
const source = readFileSync(new URL('../Sources/NitroUINavigation/HybridNavigationScreen.swift', import.meta.url), 'utf8')

const assignments = [...source.matchAll(/item\.image\s*=\s*(.+)/g)].map(match => match[1]!.trim())
const bitmapAssignments = assignments.filter(value => value.includes('.uiImage'))

test('both bitmap tab icon paths are found', () => {
  expect(bitmapAssignments.length).toBe(2)
})

test('bitmap tab icons are fit into the icon slot instead of using their intrinsic size', () => {
  for (const value of bitmapAssignments) {
    expect(value).toMatch(/fit|resiz|scal|aspect/i)
  }
})
