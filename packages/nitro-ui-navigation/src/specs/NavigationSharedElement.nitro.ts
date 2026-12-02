import { Android, iOS } from 'nitro-core'
import type { View } from 'nitro-ui-renderer/hybrids'

export * from '#nitro/NavigationSharedElement'

/** A view identified as one end of a navigation transition. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNavigationSharedElement' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridNavigationSharedElement' },
})
export declare class NavigationSharedElement extends View {
  public constructor()
  /** The identifier matched across the source and destination screens. */
  sharedElementId: string | undefined
}
