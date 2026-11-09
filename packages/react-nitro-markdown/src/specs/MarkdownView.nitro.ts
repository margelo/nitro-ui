import { iOS } from 'nitro-core'
import type { ListenerSubscription } from 'react-nitro-renderer'
import type { View } from 'react-nitro-renderer/hybrids'

export * from '#nitro/MarkdownView'

/** Native view used by the Markdown component. */
@iOS({
  language: 'swift',
  implementation: { className: 'HybridMarkdownView' },
})
export declare class MarkdownView extends View {
  public constructor()

  /** Independently rendered blocks, in document order. Initially empty. */
  blocks: string[]
  /** Whether readers can select and copy text. Defaults to true. */
  selectable: boolean
  /** Reveals newly displayed blocks through a native gradient. Defaults to false. */
  animateReveal: boolean

  /** Reports rendered content height in points, including the current height on subscription. */
  addOnContentHeightChangedListener(listener: (height: number) => void): ListenerSubscription
}
