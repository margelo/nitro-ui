import { resolve } from 'node:path';
import type { TargetConfig } from 'react-nitro-ffigen/build';

export const yogaRoot = resolve(import.meta.dir, 'yoga');

export default {
  name: 'yoga',
  header: 'yoga/Yoga.h',
  clangArgs: ['-I', yogaRoot],
  outDir: 'Generated',
  native: {
    sourceDir: 'yoga/yoga',
    target: 'yogacore',
  },
  functions: [
    'YGNodeNew',
    'YGNodeFreeRecursive',
    'YGNodeInsertChild',
    'YGNodeGetChildCount',
    'YGNodeRemoveChild',
    'YGNodeGetChild',
    'YGNodeStyleSetWidth',
    'YGNodeStyleSetWidthAuto',
    'YGNodeStyleSetHeight',
    'YGNodeStyleSetHeightAuto',
    'YGNodeStyleSetFlex',
    'YGNodeStyleSetFlexShrink',
    'YGNodeStyleSetFlexGrow',
    'YGNodeStyleSetOverflow',
    'YGNodeStyleSetMargin',
    'YGNodeStyleSetMarginAuto',
    'YGNodeStyleSetPadding',
    'YGNodeStyleSetJustifyContent',
    'YGNodeStyleSetAlignItems',
    'YGNodeStyleSetAlignSelf',
    'YGNodeStyleSetFlexDirection',
    'YGNodeStyleSetBorder',
    'YGNodeCalculateLayout',
    'YGNodeGetHasNewLayout',
    'YGNodeSetHasNewLayout',
    'YGNodeLayoutGetWidth',
    'YGNodeLayoutGetHeight',
    'YGNodeLayoutGetLeft',
    'YGNodeLayoutGetTop',
    'YGNodeSetIsReferenceBaseline',
    'YGNodeIsReferenceBaseline',
    'YGNodeGetOwner',
  ],
} satisfies TargetConfig;
