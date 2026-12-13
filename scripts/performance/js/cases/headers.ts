import type * as HeadersModule from '../../../../packages/nitro-networking/src/Headers'
import type { JsPerformanceArea, JsPerformanceCase } from '../case'

type Module = typeof HeadersModule

function fields(label: string, value: string, calls: number): JsPerformanceCase<Module> {
  return {
    extended: true,
    name: label,
    calls: calls,
    prepare: (module) => {
      const expected = value.trim()
      const row = { 'X-Value': value }
      return () => {
        if (module.requestHeaderFields(row)['x-value'] !== expected) throw new Error('Missing header')
      }
    },
  }
}

const area: JsPerformanceArea<Module> = {
  module: 'packages/nitro-networking/src/Headers.ts',
  cases: [
    {
      name: 'eight request fields',
      calls: 60_000,
      prepare: (module) => {
        const input = {
          'Accept': 'application/json',
          'Accept-Language': 'en, da;q=0.9',
          'Content-Type': 'application/json',
          'Content-Length': '112',
          'User-Agent': 'NitroUI',
          'Cache-Control': 'max-age=0',
          'X-Request': '1234',
          'If-None-Match': '"abcdef"',
        }
        return () => {
          if (module.requestHeaderFields(input)['x-request'] !== '1234') throw new Error('Missing request ID')
        }
      },
    },
    fields('long token', 'A'.repeat(2048), 20_000),
    fields('leading and trailing space', ' value ', 180_000),
    fields('outer padding', ' '.repeat(24) + 'value\r\n', 200_000),
    fields('all whitespace', '\t'.repeat(64), 100_000),
    fields('leading whitespace x256', ' '.repeat(256) + 'value', 60_000),
    fields('trailing whitespace x64', 'value' + ' '.repeat(64), 100_000),
    fields('internal whitespace x64', 'first' + ' '.repeat(64) + 'last', 40_000),
  ],
}
export default area
