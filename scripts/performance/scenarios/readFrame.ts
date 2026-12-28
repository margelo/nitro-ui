import type { ViewSpec } from 'nitro-ui-renderer'

type Frame = Parameters<ViewSpec['setFrame']>[0]

// CI runs the same suite on both revisions. Inline view.frame once the baseline includes #668.
export function readFrame(view: { readonly frame: Frame } | { getFrame(): Frame }): Frame {
  if ('frame' in view) return view.frame
  return view.getFrame()
}
