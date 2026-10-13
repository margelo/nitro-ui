import { copyFileSync } from 'node:fs'

// TypeScript does not emit authored declarations or the paired runtime module.
for (const extension of ['d.ts', 'js']) {
  copyFileSync(
    new URL(`../src/HybridObject.${extension}`, import.meta.url),
    new URL(`../lib/HybridObject.${extension}`, import.meta.url)
  )
}
