'use client'

import { useEffect, useRef } from 'react'
import styles from './site.module.css'

/** The same clip in several encodings, best first, each with its media type; the browser plays the first it can. */
export type VideoSources = { src: string; type: string }[]

/** A clip and a small still of its first frame to show while the clip loads. */
export interface HeroVideo {
  sources: VideoSources
  poster: string
}

/**
 * A black-and-white looping video tinted like the line art: black prints in
 * the page's orange and white in the page's background, done with blend modes
 * so the browser does the work every frame.
 *
 * The page opens on the small poster. The clip itself starts loading only once
 * the page has finished loading and the browser is idle, and its sharp first
 * frame then replaces the poster. It plays, muted and looping, only while the
 * pointer is over its hero, and pauses where it is when the pointer leaves.
 * With reduced motion it never plays.
 */
export function TintedVideo({ video }: { video: HeroVideo }) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const element = ref.current
    const hero = element?.closest('[data-hero]')
    if (!element || !hero) return

    // Seeking to the start hides the poster in favour of the clip's own first frame.
    const showFirstFrame = () => {
      if (element.paused) element.currentTime = 0
    }
    element.addEventListener('loadeddata', showFirstFrame, { once: true })
    const load = () => {
      element.preload = 'auto'
      element.load()
    }
    // Safari has no requestIdleCallback; a short delay after load does the same job there.
    let cancel = () => {}
    const startLoading = () => {
      if ('requestIdleCallback' in window) {
        const id = window.requestIdleCallback(load)
        cancel = () => window.cancelIdleCallback(id)
      } else {
        const id = setTimeout(load, 200)
        cancel = () => clearTimeout(id)
      }
    }
    if (document.readyState === 'complete') {
      startLoading()
    } else {
      window.addEventListener('load', startLoading, { once: true })
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const play = () => {
      if (!reduce.matches) element.play().catch(() => {})
    }
    const pause = () => element.pause()
    hero.addEventListener('pointerenter', play)
    hero.addEventListener('pointerleave', pause)
    reduce.addEventListener('change', pause)
    return () => {
      window.removeEventListener('load', startLoading)
      cancel()
      element.removeEventListener('loadeddata', showFirstFrame)
      hero.removeEventListener('pointerenter', play)
      hero.removeEventListener('pointerleave', pause)
      reduce.removeEventListener('change', pause)
    }
  }, [])

  return (
    <div className={styles.tintedVideo} aria-hidden>
      <video ref={ref} poster={video.poster} muted loop playsInline preload="none">
        {video.sources.map((source) => (
          <source key={source.src} src={source.src} type={source.type} />
        ))}
      </video>
      <div className={styles.tintPaper} />
    </div>
  )
}
