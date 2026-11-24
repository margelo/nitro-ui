'use client'

import { type KeyboardEvent, type ReactNode, useId, useState } from 'react'
import styles from './site.module.css'

export interface CodeFile {
  name: string
  code: ReactNode
}

/**
 * The same module in several files, one editor-style tab each. Every panel
 * stays mounted in one grid cell, the inactive ones hidden, so the card is as
 * tall as its longest file and doesn't jump when the tab changes.
 */
export function CodeTabs({ label, files }: { label: string; files: CodeFile[] }) {
  const [selected, setSelected] = useState(0)
  const id = useId()
  const tabId = (index: number) => `${id}-tab-${index}`
  const panelId = (index: number) => `${id}-panel-${index}`

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number
    if (event.key === 'ArrowRight') {
      next = (index + 1) % files.length
    } else if (event.key === 'ArrowLeft') {
      next = (index - 1 + files.length) % files.length
    } else {
      return
    }
    event.preventDefault()
    setSelected(next)
    document.getElementById(tabId(next))?.focus()
  }

  return (
    <div className={styles.card}>
      <div className={styles.bar}>
        <div className={styles.tabs} role="tablist" aria-label={label}>
          {files.map((file, index) => (
            <button
              key={file.name}
              id={tabId(index)}
              type="button"
              role="tab"
              className={`${styles.tab} ${styles.label}`}
              aria-selected={index === selected}
              aria-controls={panelId(index)}
              tabIndex={index === selected ? 0 : -1}
              onClick={() => setSelected(index)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {file.name}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.panels}>
        {files.map((file, index) => (
          <pre
            key={file.name}
            id={panelId(index)}
            role="tabpanel"
            aria-labelledby={tabId(index)}
            aria-hidden={index !== selected}
            className={`${styles.code} ${styles.panel}`}
          >
            <code>{file.code}</code>
          </pre>
        ))}
      </div>
    </div>
  )
}
