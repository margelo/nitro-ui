import { createRef } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Image, View } from 'nitro-ui-renderer'
import { ImageLoader, type ImageView } from 'nitro-ui-renderer/hybrids'

type Color = 'red' | 'blue'

const png = {
  red: '89504e470d0a1a0a0000000d4948445200000020000000200802000000fc18eda30000002849444154789cedcdb10d00000cc230fe7fba7d02364b99e35c326d7b07000000000000000000c51e32c3fc2e3cbe90900000000049454e44ae426082',
  blue: '89504e470d0a1a0a0000000d4948445200000020000000200802000000fc18eda30000002649444154789cedcdb109000008c0b0feffb45ee12004b2a79a63028140201008040281e049b03a4bfc2e6efecd8e0000000049454e44ae426082',
}
const imageLayout = { width: 32, height: 32 }
const rounds = 49
const rowCount = 24

function decodeFixture(color: Color): ArrayBuffer {
  const contents = png[color]
  const bytes = new Uint8Array(contents.length / 2)
  for (let index = 0; index < bytes.length; index += 1) {
    const hex = contents.slice(index * 2, index * 2 + 2)
    bytes[index] = Number.parseInt(hex, 16)
  }
  return bytes.buffer
}

export async function prepareImageCacheRebind(verifyNative: (color: Color, count: number) => Promise<void>) {
  const red = decodeFixture('red')
  const blue = decodeFixture('blue')
  let loads = 0
  function makeLoader(bytes: ArrayBuffer) {
    return new ImageLoader(async () => {
      loads += 1
      return bytes
    })
  }
  const rows = Array.from({ length: rowCount }, (_, index) => ({
    key: index,
    view: createRef<ImageView>(),
    red: makeLoader(red),
    blue: makeLoader(blue),
  }))

  function images(color: Color) {
    return (
      <View layout={{ width: 128, flexDirection: 'row', flexWrap: 'wrap' }}>
        {rows.map((row) => (
          <Image
            key={row.key}
            ref={row.view}
            image={row[color]}
            recyclingKey={color}
            decodeSize="original"
            layout={imageLayout}
          />
        ))}
      </View>
    )
  }

  const initial = images('red')
  const tree = await render(initial)
  await verifyNative('red', rowCount)
  const mounted = rows.map((row) => {
    const view = row.view.current
    if (view === null) throw new Error(`Missing native image view ${row.key}`)
    return { ref: row.view, view: view }
  })

  const warm = images('blue')
  await tree.rerender(warm)
  await verifyNative('blue', rowCount)
  expect(loads).toBe(rowCount * 2)

  const updates = Array.from({ length: rounds }, (_, index) => {
    const color = index % 2 === 0 ? 'red' : 'blue'
    return images(color)
  })

  return {
    async run() {
      // Android's warm Promise resolves inline, so both arms assign the bitmap within the commit.
      for (const update of updates) {
        await tree.rerender(update)
      }
    },
    async verify() {
      for (const { ref, view } of mounted) {
        expect(ref.current).toBe(view)
      }
      expect(loads).toBe(rowCount * 2)
      await verifyNative('red', rowCount)
    },
  }
}
