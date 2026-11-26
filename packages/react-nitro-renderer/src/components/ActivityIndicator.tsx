import { ActivityIndicator as Indicator, type ActivityIndicatorSize } from '../specs/ActivityIndicator.nitro'
import { processColor, type ColorValue } from '../ColorValue'
import { viewPropsSetters } from '../ViewPropSetters'
import { registerView } from '../ViewRegistry'
import { View, type SharedViewProps } from './View'

/** Size and animation state of the indeterminate native progress indicator. */
export type ActivityIndicatorProps = Omit<SharedViewProps, 'children'> & {
  size?: ActivityIndicatorSize
  animating?: boolean
  /** Omit to use the current platform tint. */
  color?: ColorValue
}

const NativeIndicator = registerView('ActivityIndicator', () => new Indicator(), {
  ...viewPropsSetters,
  size(view, size) {
    view.indicatorSize = size ?? 'small'
  },
  color(view, color) {
    const rgba = color === undefined ? undefined : processColor(color)
    view.setIndicatorColor(rgba)
  },
  animating(view, value) {
    view.animating = value ?? true
  },
})

export function ActivityIndicator({ size = 'small', animating, color, layout, ...props }: ActivityIndicatorProps) {
  const diameter = size === 'large' ? 36 : 20
  return (
    <View {...props} layout={{ alignItems: 'center', justifyContent: 'center', ...layout }}>
      <NativeIndicator
        size={size}
        animating={animating}
        color={color}
        layout={{ width: diameter, height: diameter }}
      />
    </View>
  )
}
