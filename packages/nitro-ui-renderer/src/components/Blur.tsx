import { createContext, useContext, useMemo, useState, type ComponentProps, type RefAttributes } from 'react'
import { viewPropsSetters } from '../ViewPropSetters'
import { registerView } from '../ViewRegistry'
import { View, type SharedViewProps } from './View'
import type { BlurMaterial as UIKitBlurMaterial } from '../specs/BlurMaterial'
import type { BlurRadii } from '../specs/BlurRadii'
import { NativeBlurTargetView } from '../specs/NativeBlurTargetView.nitro'
import { NativeBlurView } from '../specs/NativeBlurView.nitro'

/** A linear change in radius from top to bottom or left to right. Radii are in dp. */
export type BlurGradient = BlurRadii
export type BlurMaterial = UIKitBlurMaterial | 'none'

export interface AndroidBlurOptions {
  /** A uniform or linearly varying radius in dp. */
  radius: number | BlurGradient
}

export interface BlurForegroundProps extends SharedViewProps {
  /** The UIKit material on iOS. Defaults to `'systemMaterial'`. Use `'none'` to disable it. */
  material?: BlurMaterial
  /** Settings for blurring the background in the same Blur.Root on Android. */
  android?: AndroidBlurOptions
}

export type BlurRootProps = ComponentProps<typeof View>
export type BlurBackgroundProps = SharedViewProps

export interface BlurForegroundHostProps extends Omit<BlurForegroundProps, 'android'> {
  android?: AndroidBlurOptions & { target: NativeBlurTargetView | null }
}

interface BlurScope {
  target: NativeBlurTargetView | null
  setTarget(target: NativeBlurTargetView | null): void
}

const BlurRootContext = createContext<BlurScope | null>(null)

const ForegroundHost = registerView('Blur.Foreground', () => new NativeBlurView(), {
  ...viewPropsSetters,
  material: (view, material) => {
    view.material = material === 'none' ? undefined : (material ?? 'systemMaterial')
  },
  android: (view, options) => {
    if (options == null) {
      view.setAndroidBlur(undefined, undefined)
      return
    }
    const radius = options.radius
    let radii: BlurRadii
    if (typeof radius === 'number') {
      radii = { axis: 'vertical', startRadius: radius, endRadius: radius }
    } else {
      radii = radius
    }
    if (!Number.isFinite(radii.startRadius) || !Number.isFinite(radii.endRadius)
      || radii.startRadius < 0 || radii.endRadius < 0) {
      throw new RangeError('Blur radii must be finite non-negative numbers.')
    }
    view.setAndroidBlur(options.target ?? undefined, radii)
  },
})

const BackgroundHost = registerView('Blur.Background', () => new NativeBlurTargetView(), viewPropsSetters)

function Root({ children, ...props }: BlurRootProps) {
  const [target, setTarget] = useState<NativeBlurTargetView | null>(null)
  const scope = useMemo((): BlurScope => ({ target: target, setTarget: setTarget }), [target])

  return (
    <View {...props}>
      <BlurRootContext.Provider value={scope}>{children}</BlurRootContext.Provider>
    </View>
  )
}

function Background({ layout, ...props }: BlurBackgroundProps) {
  const scope = useContext(BlurRootContext)

  return <BackgroundHost {...props} ref={scope?.setTarget} layout={{ flex: 1, ...layout }} />
}

function Foreground({ android, ...props }: BlurForegroundProps & RefAttributes<NativeBlurView>) {
  const scope = useContext(BlurRootContext)

  return <ForegroundHost {...props} android={android && { radius: android.radius, target: scope?.target ?? null }} />
}

export const Blur = {
  /** Groups a background and the foreground layers that blur it. */
  Root: Root,
  /** Supplies the content that is sampled by foreground layers in the same group. */
  Background: Background,
  /** Blurs the background behind this layer while keeping its children sharp. */
  Foreground: Foreground,
} as const
