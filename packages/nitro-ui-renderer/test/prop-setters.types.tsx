import {
  applyStyleProps,
  containerStylePropSetters,
  imagePropSetters,
  imageStylePropSetters,
  registerView,
  scrollViewPropSetters,
  stylePropSetters,
  textPropSetters,
  useOnScroll,
  viewPropsSetters,
  type ImageProps,
  type PropSetter,
  type ScrollEvent,
  type ScrollViewProps,
  type TextProps,
  type ViewDefinitionMap,
  type ViewProps,
  type ViewPropSetters,
} from 'nitro-ui-renderer'
import { ImageView, Label, ScrollView as ScrollViewHybrid } from 'nitro-ui-renderer/hybrids'

type CustomTextProps = TextProps & { customTag?: string }
type CustomScrollViewProps = ScrollViewProps & { customTag?: string }
type CustomImageProps = ImageProps & { customTag?: string }
type CustomViewProps = ViewProps & { customTag?: string }

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    CustomText: { view: Label; props: CustomTextProps }
    CustomScrollView: { view: ScrollViewHybrid; props: CustomScrollViewProps }
    CustomImage: { view: ImageView; props: CustomImageProps }
    CustomView: { view: ViewDefinitionMap['View']['view']; props: CustomViewProps }
  }
}

const customTextSetters: ViewPropSetters<'CustomText'> = {
  ...textPropSetters,
  customTag: (_view, _value) => {},
}

const customScrollViewSetters: ViewPropSetters<'CustomScrollView'> = {
  ...scrollViewPropSetters,
  customTag: (_view, _value) => {},
}

const customImageSetters: ViewPropSetters<'CustomImage'> = {
  ...imagePropSetters,
  style: (view, style, previousStyle) => {
    applyStyleProps(view, style, previousStyle, imageStylePropSetters)
  },
  customTag: (_view, _value) => {},
}

const customViewSetters: ViewPropSetters<'CustomView'> = {
  ...viewPropsSetters,
  style: (view, style, previousStyle) => {
    applyStyleProps(view, style, previousStyle, containerStylePropSetters)
  },
  customTag: (_view, _value) => {},
}

export const CustomText = registerView(
  'CustomText',
  (props) => new Label(props.iosRenderer),
  customTextSetters,
)

export const CustomScrollView = registerView(
  'CustomScrollView',
  () => new ScrollViewHybrid(),
  customScrollViewSetters,
)

export const CustomImage = registerView(
  'CustomImage',
  () => new ImageView(),
  customImageSetters,
)

export const CustomView = registerView(
  'CustomView',
  () => {
    throw new Error('type-only test')
  },
  customViewSetters,
)

export function useCustomScroll(onScroll?: (event: ScrollEvent) => void) {
  return useOnScroll<ScrollViewHybrid>(onScroll)
}

export const sharedStyleSetters = stylePropSetters
export type SharedStyleSetter = PropSetter<
  ViewDefinitionMap['View']['view'],
  NonNullable<ViewProps['style']>
>
