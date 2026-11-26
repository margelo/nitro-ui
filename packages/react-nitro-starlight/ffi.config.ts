import { resolve } from 'node:path';
import type { TargetConfig } from 'react-nitro-ffigen/build';

const headers = resolve(import.meta.dir, 'Starlight/include');

export default {
  name: 'starlight',
  header: 'starlight/Layout.h',
  clangArgs: ['-I', headers],
  outDir: 'Generated',
  native: {
    sourceDir: '.',
    target: 'Starlight',
  },
  functions: [
    'SLNullNode',
    'SLNodeFromHandle',
    'SLParent',
    'SLFirstChild',
    'SLNextSibling',
    'SLChildCount',
    'SLAppendChild',
    'SLInsertBefore',
    'SLRemoveChild',
    'SLSolve',
    'SLApplyLayout',
    'SLSetWidth',
    'SLSetHeight',
    'SLSetFlexGrow',
    'SLSetFlexShrink',
    'SLSetFlexBasis',
    'SLSetFlexDirection',
    'SLSetJustifyContent',
    'SLSetAlignItems',
    'SLSetAlignSelf',
    'SLSetPositionType',
    'SLSetInset',
    'SLSetMargin',
    'SLSetPadding',
    'SLSetBorder',
  ],
} satisfies TargetConfig;
