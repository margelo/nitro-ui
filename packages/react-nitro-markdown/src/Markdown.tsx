import { useCallback, useState } from 'react'
import { registerView, viewPropsSetters } from 'react-nitro-renderer'
import type { MarkdownProps } from './MarkdownProps'
import { MarkdownView } from './specs/MarkdownView.nitro'
import { useProcessedMarkdown } from './useProcessedMarkdown'

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    Markdown: { view: MarkdownView; props: Omit<MarkdownProps, 'streaming' | 'markdown'> & { blocks: string[] } }
  }
}

const MarkdownHost = registerView(
  'Markdown',
  () => new MarkdownView(),
  {
    ...viewPropsSetters,
    blocks: (view, blocks) => {
      view.blocks = blocks ?? []
    },
    selectable: (view, selectable) => {
      view.selectable = selectable ?? true
    },
    animateReveal: (view, animateReveal) => {
      view.animateReveal = animateReveal ?? false
    },
  },
)

/** Renders native Markdown that grows as a message streams. See {@linkcode MarkdownProps}. */
export function Markdown({
  markdown,
  streaming = false,
  selectable = true,
  animateReveal = false,
  layout,
  ...props
}: MarkdownProps) {
  const [height, setHeight] = useState(0)
  const processed = useProcessedMarkdown(markdown, streaming)
  const isCurrent = processed.source === markdown && processed.streaming === streaming
  const allowSelection = isCurrent && streaming === false && selectable

  const subscribeToHeight = useCallback((view: MarkdownView | null) => {
    if (view === null) {
      return
    }
    const subscription = view.addOnContentHeightChangedListener(setHeight)
    return () => subscription.remove()
  }, [])

  return (
    <MarkdownHost
      {...props}
      ref={subscribeToHeight}
      blocks={processed.blocks}
      selectable={allowSelection}
      animateReveal={animateReveal}
      layout={{ height: height, ...layout }}
    />
  )
}
