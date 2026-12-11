import type { ComponentPropsWithRef, ReactNode } from 'react'
import { DuoFrame, type DuoPosture } from './duo-frame'
import { IPhoneFrame } from './iphone-frame'
import styles from './demo-figure.module.css'

interface FigureProps extends Pick<ComponentPropsWithRef<'figure'>, 'ref' | 'onFocusCapture' | 'onPointerDownCapture'> {
  label: string
  caption: string
  file?: string
  code: ReactNode
  duo?: DuoPosture
  controls?: ReactNode
  children: ReactNode
}

export function DemoFigure({ label, caption, file = 'App.tsx', code, duo, controls, children, ...events }: FigureProps) {
  let device: ReactNode
  if (duo === undefined) {
    device = (
      <div className={styles.device}>
        <IPhoneFrame />
        <div className={styles.screen}>{children}</div>
      </div>
    )
  } else {
    device = <DuoFrame posture={duo}>{children}</DuoFrame>
  }

  return (
    <figure {...events} aria-label={label} className={`not-prose ${styles.figure}`}>
      <div className={styles.stage} data-duo={duo}>
        <div className={styles.editor}>
          <div className={styles.file}>{file}</div>
          <pre className={styles.code}><code>{code}</code></pre>
        </div>
        {device}
      </div>
      {controls !== undefined && <div className={styles.controls}>{controls}</div>}
      <figcaption className={styles.caption}>{caption}</figcaption>
    </figure>
  )
}
