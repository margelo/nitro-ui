/** A UTF-16 span from inclusive {@linkcode TextRange.start} to exclusive {@linkcode TextRange.end}. */
export interface TextRange {
  /** The inclusive start offset, measured in UTF-16 code units. */
  start: number
  /** The exclusive end offset. Equal to start for a caret position. */
  end: number
}
