import { useId, type ReactNode } from 'react'
import { StatusIcons } from './iphone-frame'
import styles from './demo-figure.module.css'

export type DuoPosture = 'closed' | 'open'

// The closed display is 466 by 678 points and the open one 951 by 669, drawn at the same scale.
export function DuoFrame({ posture, children }: { posture: DuoPosture; children: ReactNode }) {
  return (
    <div className={styles.duo} data-posture={posture}>
      <div className={styles.duoScreen}>
        <div className={styles.duoStatus} aria-hidden="true">
          <span>9:41</span>
          <svg viewBox="284 25 89 15" fill="currentColor"><StatusIcons /></svg>
        </div>
        <div className={styles.duoContent}>{children}</div>
      </div>
    </div>
  )
}

const postures = [{ value: 'closed', label: 'Closed' }, { value: 'open', label: 'Open' }] as const

export function PostureChoices({ value, onChange }: { value: DuoPosture; onChange: (posture: DuoPosture) => void }) {
  const label = useId()
  return (
    <>
      <span id={label}>iPhone Duo</span>
      <div role="group" aria-labelledby={label}>
        {postures.map(posture => (
          <button key={posture.value} type="button" aria-pressed={posture.value === value} onClick={() => onChange(posture.value)}>
            {posture.label}
          </button>
        ))}
      </div>
    </>
  )
}
