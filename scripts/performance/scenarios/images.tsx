import { createRef, useMemo, useState, type RefObject } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Image, TapGestureRecognizer, View, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { ImageLoader } from 'nitro-ui-renderer/hybrids'
import photo from '../assets/photo.jpg'
import type { DriveInteraction, PhotoAction, VerifyPhotos } from './interactionTypes'
import { readFrame } from './readFrame'

// The native driver taps once per round and waits for this many photos. Keep both in step with BenchmarkInteraction.kt.
const rounds = 6
const photosPerRound = 6

type Photo = {
  loader: ImageLoader
  view: RefObject<ViewDefinitionMap['Image']['view'] | null>
}

const photoLayout = { width: '50%', aspectRatio: 0.8 } as const

function Gallery(props: { batches: Photo[][]; hardwareBitmaps: boolean; tapped: () => void }) {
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
        {/* The default scenario leaves the prop unset, so it does the same work on a revision without the prop. */}
        {batch.map((item, index) =>
          props.hardwareBitmaps ? (
            <Image key={index} ref={item.view} image={item.loader} androidEnableHardwareBitmap layout={photoLayout} />
          ) : (
            <Image key={index} ref={item.view} image={item.loader} layout={photoLayout} />
          ),
        )}
      </View>
    </View>
  )
}

/** Mounts photos the way an `Image` shows them by default, with their pixels on the heap. */
export function prepareImages(drive: DriveInteraction, verifyNative: VerifyPhotos) {
  return preparePhotos('images', drive, verifyNative)
}

/** Mounts the same photos with `androidEnableHardwareBitmap`. */
export function prepareHardwareImages(drive: DriveInteraction, verifyNative: VerifyPhotos) {
  return preparePhotos('hardware-images', drive, verifyNative)
}

async function preparePhotos(action: PhotoAction, drive: DriveInteraction, verifyNative: VerifyPhotos) {
  const hardwareBitmaps = action === 'hardware-images'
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
  await render(<Gallery batches={batches} hardwareBitmaps={hardwareBitmaps} tapped={tapped} />)
  return {
    run: () => drive(action),
    // The native driver checks the size of the bitmap that every image view of the last round draws.
    verify: async () => {
      expect(taps).toBe(rounds)
      const shown = batches[rounds - 1] ?? []
      expect(shown).toHaveLength(photosPerRound)
      let inGraphicsMemory = 0
      for (const item of shown) {
        const view = item.view.current
        if (view === null || view.parent === undefined) throw new Error('A photo of the last round is not mounted')
        const frame = readFrame(view)
        expect(frame.width).toBeGreaterThan(0)
        expect(frame.height).toBeGreaterThan(0)
        // An image view of a revision without the prop ignores it and keeps its photo on the heap.
        if (hardwareBitmaps && 'androidEnableHardwareBitmap' in view) inGraphicsMemory++
      }
      await verifyNative(action, inGraphicsMemory)
      for (const batch of batches) {
        for (const item of batch) item.loader.dispose()
      }
    },
  }
}
