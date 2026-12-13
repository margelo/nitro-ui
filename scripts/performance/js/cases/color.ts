import type * as Colors from '../../../../packages/nitro-ui-renderer/src/ColorValue'
import type { JsPerformanceArea, JsPerformanceCase } from '../case'

type Module = typeof Colors

function palette(name: string, count: number, make: (value: number) => string): JsPerformanceCase<Module> {
  return {
    extended: !name.includes('short hex'),
    name: name,
    calls: count <= 64 ? 6_000_000 : 180_000,
    prepare: (module) => {
      const colors = Array.from({ length: count }, (_, index) => make(index))
      const first = colors[0]
      const expected = name.includes('rgba') ? 0x00007f80 : name.includes('alpha') ? 0x000000c0 : 0x000000ff
      if (first === undefined || module.processColor(first) !== expected) throw new Error('Incorrect palette color')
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
    palette('64 repeated hex colors', 64, rgb),
    palette('4096 rotating hex colors', 4096, rgb),
    palette('4096 rotating hex colors with alpha', 4096, (value) => rgb(value) + 'c0'),
    palette('4096 short hex colors', 4096, (value) => '#' + value.toString(16).padStart(3, '0')),
    palette('4096 rgba colors', 4096, (value) => `rgba(${value % 256}, ${value >> 8}, 127, 0.5)`),
  ],
}
export default area
