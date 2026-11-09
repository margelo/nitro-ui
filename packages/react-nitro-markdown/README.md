# React Nitro Markdown

Native Markdown for React Nitro, backed by Software Mansion's
[Enriched Markdown iOS](https://github.com/software-mansion-labs/enriched-markdown-ios)
and its MD4C parser.

```tsx
import { Markdown } from 'react-nitro-markdown'

<Markdown markdown={message} streaming={isReplyIncomplete} animateReveal />
```

Pass the growing original message to `markdown`. Keep `streaming` enabled while
the reply is incomplete, including while paused. Set it to false when the reply
finishes to release its remaining blocks. With `animateReveal`, newly displayed
blocks reveal line by line through a soft gradient, in reading order. Each block
waits until the preceding block is fully visible. It defaults to false.

The display buffers unfinished blocks so text is laid out before it is revealed.
This trades the earliest partial words for stable paragraphs, headings, code,
and table columns. Two trailing blocks remain mutable until their boundaries
are confirmed. A region with reference syntax stays together until completion
so later definitions can resolve without changing already displayed content.
This can delay literal bracket text as well. The source is never repaired.

A dedicated thread owns a separate Hermes runtime. Each component owns a parser
session there; completed regions are reused and pending snapshots coalesce.
Cancellation, replacement, and unmount invalidate old work. The native renderer
parses and constructs attributed text on its own background queues. Finished
blocks keep their native views. A top-aligned geometry container prevents the
hosting view from centering content while its measured height reaches Yoga.

One native reveal sequence belongs to each reply and resets when that reply is
replaced. The gradient starts after actual native text layout. Core Animation
moves a mask across the laid-out lines without changing text storage or triggering per-frame
JavaScript updates. Reduce Motion displays each block immediately. The native
initial-reveal extension lives in the pinned Enriched Markdown dependency.
There is one rendering path; the earlier repair and incomplete-row filter have
been removed.

`selectable` defaults to true after streaming completes. Selection is confined to
each native block. Normal `layout`, `style`, and gesture props are supported; an
explicit height overrides measured content height. Fixed content stays stationary
at a fixed width and font size. Resizing, Dynamic Type, and images whose intrinsic
size arrives later can still change layout. The chat continues growing as new
blocks arrive.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for licenses. Run `bun run build`
in this package after changing worker TypeScript to regenerate
`cpp/MarkdownProcessingSource.hpp`; run `bun run specs` after changing Nitro specs.

This integration supports iOS 16 and later. Open **Streaming Markdown** in the
example app for a simulated reply with headings, lists, links, code, a table,
and Unicode text.
