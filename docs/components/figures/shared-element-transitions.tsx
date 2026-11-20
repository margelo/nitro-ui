'use client'

import { useEffect, useRef, useState } from 'react'
import { IPhoneFrame } from './iphone-frame'
import styles from './shared-element-transitions.module.css'

const covers = [
  { id: 'coast', title: 'Coast' },
  { id: 'meadow', title: 'Meadow' },
] as const
type CoverId = typeof covers[number]['id']
const shelf = { cover: 'meadow', detail: false } as const

export function SharedElementTransitionsFigure() {
  const [scene, setScene] = useState<{ cover: CoverId; detail: boolean }>(shelf)
  const [autoplay, setAutoplay] = useState(true)
  const figure = useRef<HTMLElement>(null)
  const selectedCover = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const element = figure.current
    if (autoplay === false || element === null) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return

    let openTimer: number
    let backTimer: number
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting !== true) return
      observer.disconnect()
      openTimer = window.setTimeout(() => setScene({ cover: 'meadow', detail: true }), 1000)
      backTimer = window.setTimeout(() => setScene(shelf), 3400)
    }, { threshold: 0.4 })
    observer.observe(element)

    function stopPlayback() {
      observer.disconnect()
      window.clearTimeout(openTimer)
      window.clearTimeout(backTimer)
    }

    motion.addEventListener('change', stopPlayback)
    return () => {
      stopPlayback()
      motion.removeEventListener('change', stopPlayback)
    }
  }, [autoplay])

  function goBack() {
    setAutoplay(false)
    setScene({ cover: scene.cover, detail: false })
    selectedCover.current?.focus({ preventScroll: true })
  }

  return (
    <figure
      ref={figure}
      className={`not-prose ${styles.figure}`}
      aria-label="Interactive shared element transition between the shelf and a notebook"
      onFocusCapture={() => setAutoplay(false)}
      onPointerDownCapture={() => setAutoplay(false)}
    >
      <div className={styles.stage}>
        <div className={styles.editor}>
          <div className={styles.file}>App.tsx</div>
          <pre className={styles.code}><code>
            <span data-active={scene.detail === false}>&lt;<b>SharedElement</b> id=<i>"{scene.cover}"</i>&gt;</span>
            <span>{'  '}&lt;<b>View</b> style={'{coverStyle}'} /&gt;</span>
            <span>&lt;/<b>SharedElement</b>&gt;</span>
            <span>{' '}</span>
            <span>&lt;<b>Stack.Screen</b> name=<i>"Notebook"</i></span>
            <span>{'  component={Notebook}'}</span>
            <span>{'  options={({ route }) => ({'}</span>
            <span data-active={scene.detail}>{'    '}<b>sharedElementId</b>:</span>
            <span data-active={scene.detail}>{'      route.params.coverId,'}</span>
            <span>{'  })}'}</span>
            <span>/&gt;</span>
          </code></pre>
        </div>

        <div className={styles.device}>
          <IPhoneFrame />
          <div className={styles.screen}>
            <div className={styles.navBar}>
              {scene.detail && <button className={styles.back} onClick={goBack}>Back</button>}
              <strong>{scene.detail ? 'Notebook' : 'Shelf'}</strong>
            </div>
            {covers.map(({ id, title }) => {
              const selected = scene.cover === id
              const open = selected && scene.detail
              const hidden = scene.detail && selected === false

              return (
                <button
                  key={id}
                  ref={selected ? selectedCover : undefined}
                  className={styles.cover}
                  data-cover={id}
                  aria-expanded={open}
                  aria-hidden={hidden}
                  disabled={hidden}
                  aria-label={open ? `Return ${title} to the shelf` : `Open ${title}`}
                  onClick={() => {
                    setAutoplay(false)
                    setScene({ cover: id, detail: open === false })
                  }}
                >
                  <span>{title}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <figcaption className={styles.caption}>Select a cover to open it, then go back to the shelf.</figcaption>
    </figure>
  )
}
