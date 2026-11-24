import { expect, test } from 'bun:test'
import { processColor } from '../src/ColorValue'

test('passes 0xRRGGBBAA numbers through', () => {
  expect(processColor(0xffa500ff)).toBe(0xffa500ff)
  expect(processColor(0)).toBe(0)
})

test('converts CSS color strings to 0xRRGGBBAA', () => {
  expect(processColor('red')).toBe(0xff0000ff)
  expect(processColor('transparent')).toBe(0x00000000)
  expect(processColor('#f00')).toBe(0xff0000ff)
  expect(processColor('#f008')).toBe(0xff000088)
  expect(processColor('#ffa500')).toBe(0xffa500ff)
  expect(processColor('#ffa50080')).toBe(0xffa50080)
  expect(processColor('rgb(255, 165, 0)')).toBe(0xffa500ff)
  expect(processColor('rgba(255, 0, 0, 0.5)')).toBe(0xff000080)
  expect(processColor('hsl(120, 100%, 50%)')).toBe(0x00ff00ff)
})

test('returns the same result for a repeated color', () => {
  expect(processColor('rebeccapurple')).toBe(0x663399ff)
  expect(processColor('rebeccapurple')).toBe(0x663399ff)
  expect(processColor('rgba(0, 128, 0, 0.25)')).toBe(0x00800040)
  expect(processColor('rgba(0, 128, 0, 0.25)')).toBe(0x00800040)
  expect(() => processColor('notacolor-repeated')).toThrow()
  expect(() => processColor('notacolor-repeated')).toThrow()
})

test('throws for values that are not colors', () => {
  expect(() => processColor('notacolor')).toThrow('Invalid color "notacolor".')
  expect(() => processColor(1.5)).toThrow('Invalid color "1.5".')
  expect(() => processColor(0x1ffffffff)).toThrow()
})
