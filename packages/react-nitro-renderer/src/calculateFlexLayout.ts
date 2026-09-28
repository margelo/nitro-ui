/// <reference path="../../ffigen/targets/yoga/Generated/api.d.ts" />

import type { Frame } from './specs/Frame'
import type { Size } from './specs/Size'

/** Calculate child frames for a fixed-size row or column using native Yoga. */
export function calculateFlexLayout(
  size: Size,
  children: readonly Size[],
  direction: 'row' | 'column',
): Frame[] {
  const yoga = globalThis.yoga
  const root = yoga.YGNodeNew()
  try {
    yoga.YGNodeStyleSetWidth(root, size.width)
    yoga.YGNodeStyleSetHeight(root, size.height)
    const flexDirection = direction === 'row'
      ? yoga.YGFlexDirectionRow
      : yoga.YGFlexDirectionColumn
    yoga.YGNodeStyleSetFlexDirection(root, flexDirection)

    const nodes: yogaTypes.YGNodeRef[] = []
    for (const child of children) {
      const node = yoga.YGNodeNew()
      yoga.YGNodeInsertChild(root, node, nodes.length)
      nodes.push(node)
      yoga.YGNodeStyleSetWidth(node, child.width)
      yoga.YGNodeStyleSetHeight(node, child.height)
    }

    yoga.YGNodeCalculateLayout(root, size.width, size.height, yoga.YGDirectionLTR)
    const frames: Frame[] = []
    for (const node of nodes) {
      const x = yoga.YGNodeLayoutGetLeft(node)
      const y = yoga.YGNodeLayoutGetTop(node)
      const width = yoga.YGNodeLayoutGetWidth(node)
      const height = yoga.YGNodeLayoutGetHeight(node)
      frames.push({ x, y, width, height })
    }
    return frames
  } finally {
    yoga.YGNodeFreeRecursive(root)
  }
}
