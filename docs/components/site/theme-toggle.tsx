'use client'

import { useTheme } from 'fumadocs-ui/provider/base'
import { MoonIcon, SunIcon } from './icons'
import styles from './site.module.css'

/**
 * Switches between light and dark, shared with the docs through Fumadocs'
 * theme provider. Both icons render and CSS shows the one for the current
 * theme, so the server render matches before the theme is known.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <button
      type="button"
      className={`${styles.btn} ${styles.ghost} ${styles.small} ${styles.iconOnly}`}
      aria-label="Toggle dark mode"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      <span className={styles.moonIcon}>
        <MoonIcon />
      </span>
      <span className={styles.sunIcon}>
        <SunIcon />
      </span>
    </button>
  )
}
