import { createRef, useMemo, useState, type RefObject } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Image, TapGestureRecognizer, View, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { ImageLoader } from 'nitro-ui-renderer/hybrids'
import photo from '../assets/photo.jpg'
import type { DriveInteraction } from './interactionTypes'

// The native driver taps once per round and waits for this many photos. Keep both in step with BenchmarkInteraction.kt.
const rounds = 6
const photosPerRound = 6

type Photo = {
  loader: ImageLoader
  view: RefObject<ViewDefinitionMap['Image']['view'] | null>
}

function Gallery(props: { batches: Photo[][]; tapped: () => void }) {
  const [round, setRound] = useState(0)
  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => {
      props.tapped()
      setRound((current) => current + 1)
    }
    return [tap]
  }, [props.tapped])
  // Before the first tap there is no batch to show.
  const batch = props.batches[round - 1] ?? []
  return (
    <View layout={{ flex: 1 }} gestureRecognizers={gestures}>
      <View key={round} layout={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {batch.map((item, index) => (
          <Image key={index} ref={item.view} image={item.loader} layout={{ width: '50%', aspectRatio: 0.8 }} />
        ))}
      </View>
    </View>
  )
}

export async function prepareImages(drive: DriveInteraction) {
  // Every photo gets its own loader over encoded bytes, like a list of downloaded pictures.
  // No decode is shared, so each round decodes and displays six photos at the size of their views.
  const original = await photo.loadImage()
  const encoded = await original.toEncodedImageDataAsync('jpg', 85)
  const batches = Array.from({ length: rounds }, () =>
    Array.from({ length: photosPerRound }, (): Photo => ({
      loader: new ImageLoader(async () => encoded.buffer),
      view: createRef(),
    })),
  )
  let taps = 0
  function tapped() {
    taps++
  }
  await render(<Gallery batches={batches} tapped={tapped} />)
  return {
    run: () => drive('images'),
    // The native driver checks the bitmap that every image view of the last round draws.
    verify: () => {
      expect(taps).toBe(rounds)
      const shown = batches[rounds - 1] ?? []
      expect(shown).toHaveLength(photosPerRound)
      for (const item of shown) {
        const view = item.view.current
        if (view === null || view.parent === undefined) throw new Error('A photo of the last round is not mounted')
        const frame = view.getFrame()
        expect(frame.width).toBeGreaterThan(0)
        expect(frame.height).toBeGreaterThan(0)
      }
      for (const batch of batches) {
        for (const item of batch) item.loader.dispose()
      }
    },
  }
}
