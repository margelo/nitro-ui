import { PerformanceAnalytics, ThreadBenchmark } from '@callstack/nitro-performance-analytics'
import { expect, it, render } from 'nitro-ui-harness'
import { MMKV } from 'nitro-mmkv'
import { Text, View } from 'nitro-ui-renderer'

const rows = Array.from({ length: 48 }, (_, index) => index)
const keys = Array.from({ length: 256 }, (_, index) => `item-${index}`)
export const resultHost = 'http://127.0.0.1:9875'

function Rows({ revision }: { revision: number }) {
  return (
    <View>
      {rows.map((row) => (
        <View key={row} layout={{ height: 16 }}>
          <Text>{`Row ${row}, revision ${revision}`}</Text>
        </View>
      ))}
    </View>
  )
}

export async function post(route: string, message: object) {
  const body = JSON.stringify(message)
  const response = await fetch(resultHost + route, { method: 'POST', body: body })
  const acknowledgement = await response.text()
  if (!response.ok) throw new Error(`Benchmark host rejected ${route}: ${response.status} ${acknowledgement}`)
}

export function registerWorkloads(nonce: string, readPasses: number, collectCounters: boolean) {
  it('measures MMKV reads and React commits on Android', async () => {
    const store = new MMKV({ id: 'adc-performance' })
    for (const [value, key] of keys.entries()) store.set(key, value)
    const tree = await render(<Rows revision={0} />)

    PerformanceAnalytics.init({
      host: resultHost,
      apiKey: 'ps_local_benchmark',
      sampleIntervalMs: 60_000,
      autoInjectFCP: false,
      enableTouchTracking: false,
    })
    const requestedAt = Date.now()
    PerformanceAnalytics.flushNow()
    await post('/before', { nonce: nonce, requestedAt: requestedAt })
    const startedAt = Date.now()
    const totalPasses = readPasses * 8
    const mmkvWindow = collectCounters ? new ThreadBenchmark('mmkv') : undefined
    const readStart = performance.now()
    let checksum = 0
    for (let pass = 0; pass < totalPasses; pass++) {
      for (const key of keys) {
        const value = store.getNumber(key)
        if (value === undefined) throw new Error(`Missing MMKV key ${key}`)
        checksum += value
      }
    }
    const mmkvReadMs = performance.now() - readStart
    const mmkvCounters = mmkvWindow?.end()
    const expected = totalPasses * keys.length * (keys.length - 1) / 2
    expect(checksum).toBe(expected)

    const renderWindow = collectCounters ? new ThreadBenchmark('render') : undefined
    const renderStart = performance.now()
    for (let revision = 1; revision <= 96; revision++) {
      await tree.rerender(<Rows revision={revision} />)
    }
    const renderUpdateMs = performance.now() - renderStart
    const renderCounters = renderWindow?.end()
    const endedAt = Date.now()
    PerformanceAnalytics.flushNow()
    await post('/result', {
      mmkvCounters: mmkvCounters, renderCounters: renderCounters,
      nonce: nonce, startedAt: startedAt, endedAt: endedAt, mmkvReadMs: mmkvReadMs, renderUpdateMs: renderUpdateMs,
    })
  }, 60_000)
}
