'use client'

import { useState } from 'react'
import { CodeCard } from './code-sample'
import styles from './code-sample.module.css'

/** Each native view the screen creates, the lines of code that create it, and its iOS and Android classes. */
const views = [
  { name: 'View', lines: [9, 16], native: 'UIView · ViewGroup', depth: 0 },
  { name: 'Text', lines: [10], native: 'UILabel · TextView', depth: 1 },
  { name: 'TextInput', lines: [11, 12, 13, 14], native: 'UITextField · EditText', depth: 1 },
  { name: 'Text', lines: [15], native: 'UILabel · TextView', depth: 1 },
]

/** The code next to the native views it becomes; pointing at a view lights the lines behind it. */
export function CodeBecomes() {
  const [active, setActive] = useState(2)
  const lit = views[active]?.lines ?? []
  return (
    <div className={styles.becomes}>
      <CodeCard lit={lit} />
      <div className={styles.card}>
        <div className={styles.bar}>Native views</div>
        <ul className={styles.tree}>
          {views.map((view, index) => (
            <li
              key={`${view.name}-${view.lines[0] ?? index}`}
              className={view.depth === 1 ? styles.depth1 : undefined}
              data-active={index === active}
              onPointerEnter={() => setActive(index)}
            >
              <span>{view.name}</span>
              <span>{view.native}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
