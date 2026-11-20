import type { ComponentPropsWithRef, ReactNode } from 'react'
import { IPhoneFrame } from './iphone-frame'
import styles from './demo-figure.module.css'

interface FigureProps extends Pick<ComponentPropsWithRef<'figure'>, 'ref' | 'onFocusCapture' | 'onPointerDownCapture'> {
  label: string
  caption: string
  code: ReactNode
  children: ReactNode
  fullPhone?: boolean
}

export function DemoFigure({ label, caption, code, children, fullPhone, ...events }: FigureProps) {
  return (
    <figure {...events} aria-label={label} className={`not-prose ${styles.figure}`}>
      <div className={styles.stage} data-full-phone={fullPhone}>
        <div className={styles.editor}>
          <div className={styles.file}>App.tsx</div>
          <pre className={styles.code}><code>{code}</code></pre>
        </div>
        <div className={styles.device}>
          <IPhoneFrame />
          <div className={styles.screen}>{children}</div>
        </div>
      </div>
      <figcaption className={styles.caption}>{caption}</figcaption>
    </figure>
  )
}
