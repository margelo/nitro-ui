import { iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/MarkdownProcessor'

/** Processes snapshots for the Markdown component without entering the app's JavaScript runtime. */
@iOS({
  language: 'c++',
  implementation: {
    className: 'HybridMarkdownProcessor',
    include: '<ReactNitroMarkdown/HybridMarkdownProcessor.hpp>',
  },
})
export declare class MarkdownProcessor extends HybridObject {
  public constructor()

  /** Collects stable blocks while streaming, or all blocks after completion. Superseded work resolves with undefined. */
  process(markdown: string, streaming: boolean): Promise<string[] | undefined>
  /** Invalidates this processor's pending and in-flight snapshots. */
  cancel(): void
}
