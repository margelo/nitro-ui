import type { ReactNode } from 'react'
import { MaskedView as NativeMaskedViewSpec } from '../specs/MaskedView.nitro'
import { registerView } from '../ViewRegistry'
import { viewPropsSetters } from '../ViewPropSetters'
import { View, type ViewProps } from './View'
import type { ColorValue } from '../ColorValue'

/** Content, layout, and alpha mask for {@linkcode MaskedView}. */
export type MaskedViewProps = ViewProps<ColorValue> & {
  /** The mask's alpha controls content visibility. Its colors are ignored. */
  maskElement: ReactNode
}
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
