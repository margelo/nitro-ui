import type { SLNodeRef } from 'react-nitro-starlight'
import type { View } from './specs/View.nitro'

export function getViewLayoutNode(view: View): SLNodeRef {
  return starlight.SLNodeFromHandle(view.layoutNodePtr)
}
