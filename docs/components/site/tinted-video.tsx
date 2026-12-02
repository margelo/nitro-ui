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
 * frame then replaces the poster. It plays, muted and looping, only while a
 * mouse or pen pointer is over its hero, and pauses where it is when the
 * pointer leaves or the tab is hidden. With reduced motion it never plays.
 */
export function TintedVideo({ video }: { video: HeroVideo }) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const element = ref.current
    const hero = element?.closest('[data-hero]')
    if (!element || !(hero instanceof HTMLElement)) return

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
      if (!reduce.matches && !document.hidden) element.play().catch(() => {})
    }
    const pause = () => element.pause()
    // A tap fires enter and leave back to back, so only a hovering pointer plays the clip.
    const onPointerEnter = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') play()
    }
    const onPointerLeave = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') pause()
    }
    // Safari refuses play() without a user gesture in Low Power Mode or with
    // auto-play turned off for the site. A press in the hero is one, so try again then.
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' && element.paused) play()
    }
    // Safari pauses the clip in a hidden tab and can drop its frame, leaving
    // the hero blank when the tab comes back. Pause on the way out. On the way
    // back, play again if the pointer is still over the hero, or else redraw the
    // paused frame with a seek. WebKit skips a seek to the current time, so it
    // moves by a millisecond.
    const onVisibilityChange = () => {
      if (document.hidden) {
        pause()
      } else if (hero.matches(':hover')) {
        play()
      } else if (element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        const time = element.currentTime
        element.currentTime = time >= 0.001 ? time - 0.001 : time + 0.001
      }
    }
    // A page restored from the back-forward cache comes back the same way.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onVisibilityChange()
    }
    hero.addEventListener('pointerenter', onPointerEnter)
    hero.addEventListener('pointerleave', onPointerLeave)
    hero.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pageshow', onPageShow)
    reduce.addEventListener('change', pause)
    return () => {
      window.removeEventListener('load', startLoading)
      cancel()
      element.removeEventListener('loadeddata', showFirstFrame)
      hero.removeEventListener('pointerenter', onPointerEnter)
      hero.removeEventListener('pointerleave', onPointerLeave)
      hero.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pageshow', onPageShow)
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
