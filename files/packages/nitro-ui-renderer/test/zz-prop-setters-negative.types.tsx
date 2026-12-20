import {
  imagePropSetters,
  scrollViewPropSetters,
  textPropSetters,
  type ViewPropSetters,
} from 'nitro-ui-renderer'
import type { Label } from 'nitro-ui-renderer/hybrids'

// Positive: spreading works into the built-in types too.
export const t: ViewPropSetters<'Text'> = { ...textPropSetters }
export const s: ViewPropSetters<'ScrollView'> = { ...scrollViewPropSetters }
export const i: ViewPropSetters<'Image'> = { ...imagePropSetters }

// The exported objects keep concrete keys (not widened to Partial/any).
export const hasIosRenderer: (typeof textPropSetters)['iosRenderer'] = textPropSetters.iosRenderer
export const hasHardwareBitmap = imagePropSetters.androidEnableHardwareBitmap
export const hasNested = scrollViewPropSetters.isNestedScrollingEnabled

// The view parameter is the concrete Label, not any.
export type ColorViewParam = Parameters<typeof textPropSetters.color>[0]
export const viewIsLabel: Label extends ColorViewParam ? (ColorViewParam extends Label ? true : false) : false = true

// @ts-expect-error a key that is not a known prop is rejected
export const noSuchKey = textPropSetters.notAProp

export const wrongValue: ViewPropSetters<'Text'> = {
  ...textPropSetters,
  // @ts-expect-error fontSize is a number, not a string-only parameter
  fontSize: (_view, _value: string) => {},
}

export const wrongScroll: ViewPropSetters<'ScrollView'> = {
  ...scrollViewPropSetters,
  // @ts-expect-error showsVerticalScrollIndicator takes boolean | undefined
  showsVerticalScrollIndicator: (_view, _value: number) => {},
}

// @ts-expect-error Text setters do not fit Image (incompatible view/prop types)
export const crossed: ViewPropSetters<'Image'> = { ...textPropSetters }
