import { useEffect, useState } from 'react'
import type { Image } from 'react-nitro-renderer/hybrids'
import type { MediaSource } from './specs/MediaSource'
import { VideoThumbnails, type ThumbnailOptions } from './specs/VideoThumbnails.nitro'

let thumbnails: VideoThumbnails | undefined

function sharedThumbnails(): VideoThumbnails {
  thumbnails ??= new VideoThumbnails()
  return thumbnails
}

/** The result of {@link useVideoThumbnails}. */
export interface VideoThumbnailsState {
  /** One image per time, once generated. */
  images: Image[] | undefined
  error: Error | undefined
}

/**
 * Generates thumbnails for `source` at `times`, in seconds, and regenerates them when either changes.
 * Pass `undefined` as the source to generate nothing.
 */
export function useVideoThumbnails(
  source: MediaSource | undefined,
  times: number[],
  options?: ThumbnailOptions,
): VideoThumbnailsState {
  const [state, setState] = useState<VideoThumbnailsState>({ images: undefined, error: undefined })
  const key = JSON.stringify([source, times, options])
  useEffect(() => {
    if (source === undefined) {
      setState({ images: undefined, error: undefined })
      return
    }
    let isCurrent = true
    setState({ images: undefined, error: undefined })
    sharedThumbnails()
      .generate(source, times, options)
      .then(
        (images) => {
          if (isCurrent) setState({ images: images, error: undefined })
        },
        (reason: unknown) => {
          if (!isCurrent) return
          setState({ images: undefined, error: reason instanceof Error ? reason : new Error(String(reason)) })
        },
      )
    return () => {
      isCurrent = false
    }
    // `key` covers the contents of `source`, `times` and `options`.
  }, [key])
  return state
}
