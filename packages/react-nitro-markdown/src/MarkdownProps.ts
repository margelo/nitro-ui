import type { ViewProps } from 'react-nitro-renderer'
import type { Markdown } from './Markdown'

/** Properties for {@linkcode Markdown}. */
export interface MarkdownProps extends Omit<ViewProps, 'children'> {
  /** The original Markdown message, including any incomplete trailing syntax. */
  markdown: string
  /** Buffers unfinished blocks while tokens arrive. Set to false when the message finishes. Defaults to false. */
  streaming?: boolean
  /** Allows text selection after streaming finishes. Defaults to true. */
  selectable?: boolean
  /** Reveals each newly displayed block with a gradient after native layout completes. Defaults to false. */
  animateReveal?: boolean
}
