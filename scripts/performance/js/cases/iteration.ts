import type * as HeadersModule from '../../../../packages/nitro-networking/src/Headers'
import type { JsPerformanceArea, JsPerformanceCase } from '../case'

type Module = typeof HeadersModule

function iterate(count: number, kind: 'first' | 'repeat' | 'mutating'): JsPerformanceCase<Module> {
  return {
    extended: count !== 8 || kind !== 'repeat',
    name: kind + ' forEach, ' + count + ' headers',
    calls: Math.ceil((kind === 'repeat' ? 500_000 : 100_000) / count),
    prepare: (module) => {
      const rows = Array.from({ length: count }, (_, n) => ({ name: 'X-Field-' + n, value: 'sample' }))
      const cached = module.Headers.fromResponse(rows)
      const mutable = new module.Headers(cached)
      let visited = 0
      function read(value: string, key: string, headers: HeadersModule.Headers) {
        visited += value.length
        if (kind === 'mutating' && key === 'x-field-0') headers.set('x-field-1', 'sample')
      }
      return () => {
        const headers = kind === 'repeat' ? cached : kind === 'first' ? module.Headers.fromResponse(rows) : mutable
        visited = 0
        headers.forEach(read)
        if (visited !== count * 6) throw new Error('Missing header')
      }
    },
  }
}

const area: JsPerformanceArea<Module> = {
  module: 'packages/nitro-networking/src/Headers.ts',
  cases: [8, 64].flatMap((count) => [iterate(count, 'first'), iterate(count, 'repeat'), iterate(count, 'mutating')]),
}
export default area
