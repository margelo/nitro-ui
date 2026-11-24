'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './site.module.css'

/** The logo's lines lean 30 degrees from vertical. */
const SKEW = Math.tan(Math.PI / 6)
/** A cell's width along the rows, in CSS pixels. */
const CELL_WIDTH = 56
/** A cell's height before it's fitted to the card. */
const CELL_HEIGHT = 40
/** The share of cells that take a tint. */
const TINTED = 0.12

/** A cell's random value, 0 to 1, the same however the plate resizes. */
function noise(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

interface Layout {
  width: number
  height: number
  cells: { key: string; points: string; tint: number | null }[]
  lines: { key: string; x1: number; y1: number; x2: number; y2: number }[]
}

/**
 * The slanted grid behind the file tree, after the logo's: rows framed on the
 * card's top and bottom, columns leaning like the logo's lines, a few cells
 * tinted orange, and any cell lighting up under the pointer. Its parent holds
 * the card as a `.card` element.
 */
export function SlantGrid() {
  const ref = useRef<SVGSVGElement>(null)
  const [layout, setLayout] = useState<Layout | null>(null)

  useEffect(() => {
    const svg = ref.current
    const plate = svg?.parentElement
    const card = plate?.querySelector(`.${styles.card}`)
    if (!svg || !plate || !card) return
    const measure = () => setLayout(gridLayout(plate.getBoundingClientRect(), card.getBoundingClientRect()))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(plate)
    observer.observe(card)
    return () => observer.disconnect()
  }, [])

  return (
    <svg ref={ref} aria-hidden className={styles.grid} viewBox={layout ? `0 0 ${layout.width} ${layout.height}` : undefined}>
      {layout && (
        <>
          <g className={styles.gridCells}>
            {layout.cells.map((cell) =>
              cell.tint === null ? null : <polygon key={cell.key} points={cell.points} fillOpacity={cell.tint} />,
            )}
          </g>
          <g className={styles.gridHover}>
            {layout.cells.map((cell) => (
              <polygon key={cell.key} points={cell.points} />
            ))}
          </g>
          <g className={styles.gridLines}>
            {layout.lines.map((line) => (
              <line key={line.key} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
            ))}
          </g>
        </>
      )}
    </svg>
  )
}

function gridLayout(plate: DOMRect, card: DOMRect): Layout {
  const width = plate.width
  const height = plate.height
  // Rows fall just outside the card's top and bottom, the height stretched so a whole number fit between.
  const top = Math.round(card.top - plate.top) - 1
  const bottom = Math.round(card.bottom - plate.top)
  const rowHeight = (bottom - top) / Math.max(1, Math.round((bottom - top) / CELL_HEIGHT))
  const rows: number[] = []
  for (let y = top - Math.floor(top / rowHeight) * rowHeight; y <= height; y += rowHeight) rows.push(Math.round(y))
  // Columns are measured along the top edge and lean left as they go down, so start far enough right.
  const left = Math.round(card.left - plate.left) - 1
  const start = -height * SKEW - CELL_WIDTH
  const columns: number[] = []
  for (let x = left - Math.ceil((left - start) / CELL_WIDTH) * CELL_WIDTH; x <= width + CELL_WIDTH + height * SKEW; x += CELL_WIDTH) {
    columns.push(x)
  }

  const cells: Layout['cells'] = []
  for (const [r, y0] of rows.entries()) {
    const y1 = rows[r + 1]
    if (y1 === undefined) continue
    for (const [k, x0] of columns.entries()) {
      const x1 = columns[k + 1]
      if (x1 === undefined) continue
      const points = [
        `${x0 + 1 - y0 * SKEW},${y0}`,
        `${x1 - y0 * SKEW},${y0}`,
        `${x1 - y1 * SKEW},${y1}`,
        `${x0 + 1 - y1 * SKEW},${y1}`,
      ].join(' ')
      let tint: number | null
      if (noise(k, r) < TINTED) {
        tint = (k + r) % 2 === 0 ? 0.16 : 0.07
      } else {
        tint = null
      }
      cells.push({ key: `${k}:${r}`, points: points, tint: tint })
    }
  }

  const lines: Layout['lines'] = []
  for (const y of rows) {
    if (y > 6 && y < height - 6) lines.push({ key: `y${y}`, x1: 0, y1: y + 0.5, x2: width, y2: y + 0.5 })
  }
  for (const x of columns) {
    lines.push({ key: `x${x}`, x1: x + 0.5, y1: 0, x2: x + 0.5 - height * SKEW, y2: height })
  }
  return { width: width, height: height, cells: cells, lines: lines }
}
