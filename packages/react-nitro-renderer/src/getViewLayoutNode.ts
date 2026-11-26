import type { NLNodeRef } from 'react-nitro-layout'
import type { View } from './specs/View.nitro'

export function getViewLayoutNode(view: View): NLNodeRef {
  return nitroLayout.NLNodeFromHandle(view.layoutNodePtr)
}
