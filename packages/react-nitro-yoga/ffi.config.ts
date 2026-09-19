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
    'YGNodeStyleSetWidth',
    'YGNodeStyleSetHeight',
    'YGNodeStyleSetFlexDirection',
    'YGNodeCalculateLayout',
    'YGNodeLayoutGetWidth',
    'YGNodeLayoutGetHeight',
    'YGNodeLayoutGetLeft',
    'YGNodeLayoutGetTop',
    'YGNodeSetIsReferenceBaseline',
    'YGNodeIsReferenceBaseline',
  ],
} satisfies TargetConfig;
