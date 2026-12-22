import type { JsPerformanceArea, JsPerformanceCase } from '../performance/js/case'

type Module = { processColor: (color: number | string) => number }

function palette(name: string, count: number, calls: number, make: (value: number) => string | number, expected: number): JsPerformanceCase<Module> {
  return {
    name: name,
    calls: calls,
    prepare: (module) => {
      const colors = Array.from({ length: count }, (_, index) => make(index))
      const first = colors[0]
      if (first === undefined || module.processColor(first) !== expected) throw new Error('Incorrect palette color ' + name)
      let cursor = 0
      return () => {
        const color = colors[cursor]
        if (color === undefined) throw new Error('Empty palette')
        cursor = (cursor + 1) % colors.length
        module.processColor(color)
      }
    },
  }
}

function rgb(index: number) {
  return '#' + ((index * 65793) % 0x1000000).toString(16).padStart(6, '0')
}

const area: JsPerformanceArea<Module> = {
  module: 'packages/nitro-ui-renderer/src/ColorValue.ts',
  cases: [
    palette('short-hex-4096', 4096, 180_000, (v) => '#' + v.toString(16).padStart(3, '0'), 0x000000ff),
    palette('short-hex-alpha-4096', 4096, 180_000, (v) => '#' + v.toString(16).padStart(4, '0'), 0x00000000),
    palette('hex6-4096', 4096, 180_000, rgb, 0x000000ff),
    palette('hex8-4096', 4096, 180_000, (v) => rgb(v) + 'c0', 0x000000c0),
    palette('rgba-4096', 4096, 180_000, (v) => `rgba(${v % 256}, ${v >> 8}, 127, 0.5)`, 0x00007f80),
    palette('control-numeric-4096', 4096, 6_000_000, (v) => v, 0),
  ],
}
export default area
