import type { InputOptions } from 'rolldown'

/** Resolution for web bundles: the `web` export condition and `.web.*` files win over their native counterparts. */
export const webResolve: NonNullable<InputOptions['resolve']> = {
  conditionNames: ['web', 'browser', 'import', 'module', 'default'],
  mainFields: ['browser', 'module', 'main'],
  extensions: ['.web.tsx', '.web.ts', '.web.jsx', '.web.mjs', '.web.js', '.tsx', '.ts', '.jsx', '.mjs', '.js', '.json'],
}
