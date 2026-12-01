import { MaskedView as NativeMaskedViewSpec } from '../specs/MaskedView.nitro'
import { registerView } from '../ViewRegistry'
import { viewPropsSetters } from '../ViewPropSetters'
import type { MaskedViewProps } from '../types/ComponentProps'
import { View } from './View'

export type { MaskedViewProps }
/**
 * Host view underlying {@linkcode MaskedView}. Its first child supplies the alpha mask;
 * later children supply content. Prefer {@linkcode MaskedView} to keep mask layout separate from content.
 */
export const NativeMaskedView = registerView('MaskedView', () => new NativeMaskedViewSpec(), viewPropsSetters)

/**
 * Reveals children through the alpha of {@linkcode MaskedViewProps.maskElement}.
 * The mask fills the view, does not participate in content layout, and cannot receive touches.
 * Transparent mask pixels hide content; an empty mask hides all content.
 */
export function MaskedView({ maskElement, children, ...props }: MaskedViewProps) {
  return (
    <NativeMaskedView {...props}>
      <View isUserInteractionEnabled={false} layout={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
        {maskElement}
      </View>
      {children}
    </NativeMaskedView>
  )
}
