import type { NLNodeRef } from 'react-nitro-layout'
import type { View } from '../specs/View.nitro'

/** Native layout nodes do not exist on the web, where the browser lays out views with CSS. */
export function getViewLayoutNode(_view: View): NLNodeRef {
  throw new Error('getViewLayoutNode is not available on the web. The browser lays out views with CSS.')
}
