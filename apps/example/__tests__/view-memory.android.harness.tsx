import { expect, it, render } from 'nitro-ui-harness'
import { Text, View } from 'nitro-ui-renderer'

function externalBytes() {
  const read: unknown = Reflect.get(HermesInternal, 'getInstrumentedStats')
  if (typeof read !== 'function') throw new Error('Hermes does not report its statistics')
  const stats: unknown = read.call(HermesInternal)
  if (typeof stats !== 'object' || stats === null || !('js_externalBytes' in stats)) {
    throw new Error('Hermes does not report its external memory')
  }
  const bytes = stats.js_externalBytes
  if (typeof bytes !== 'number') throw new Error('Invalid Hermes external memory reading')
  return bytes
}

it('reports mounted Android containers and labels to Hermes as external memory', async () => {
  const count = 64
  const rows = Array.from({ length: count }, (_, index) => (
    <View key={index} layout={{ height: 4 }}>
      <Text>{`Row ${index}`}</Text>
    </View>
  ))
  await render(<View>{rows}</View>)

  // A GC during mount can release wrappers from earlier tests. Check a lower bound
  // on the live tree instead of subtracting the previous heap's external memory.
  const minimumBytes = ((count + 1) * 17 + count * 20) * 1024
  const bytes = externalBytes()
  expect(bytes).toBeGreaterThanOrEqual(minimumBytes)
})
