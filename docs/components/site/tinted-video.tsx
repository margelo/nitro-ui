'use client'

import { useEffect, useRef } from 'react'
import styles from './site.module.css'

/**
 * A black-and-white looping video tinted like the line art: black prints in
 * the page's orange and white in the page's background, done with blend modes
 * so the browser does the work every frame. It autoplays muted and loops, and
 * holds its first frame for reduced motion.
 */
export function TintedVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => {
      if (reduce.matches) {
        video.pause()
      } else {
        video.play().catch(() => {})
      }
    }
    apply()
    reduce.addEventListener('change', apply)
    return () => reduce.removeEventListener('change', apply)
  }, [])

  return (
    <div className={styles.tintedVideo} aria-hidden>
      <video ref={ref} src={src} autoPlay muted loop playsInline preload="auto" />
      <div className={styles.tintPaper} />
    </div>
  )
}
