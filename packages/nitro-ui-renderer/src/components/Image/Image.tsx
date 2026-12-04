import { ImageView, type DropShadowOptions } from "../../specs/Image/ImageView.nitro";
import type { View as NativeView } from "../../specs/View.nitro";
import type { PropertiesOf } from "../../types/PropertiesOf";
import { applyLayoutProps } from "../../LayoutPropSetters";
import { viewPropsSetters } from "../../ViewPropSetters";
import { registerView } from "../../ViewRegistry";
import type { SharedStyleProps, SharedViewProps } from "../View";
import type { ColorValue } from "../../ColorValue";
import { applyStyleProps, imageStylePropSetters } from "../../StylePropSetters";

/** A shadow cast by the painted alpha, in logical units. */
export type DropShadow = Pick<DropShadowOptions, "offsetX" | "offsetY"> & {
  standardDeviation?: number;
  color: ColorValue;
};

export type ImageFilterStyle = {
  /** Each filter acts on the result of the previous filter. Requires Android API 31 or later. */
  filter?: readonly { dropShadow: DropShadow }[];
};

export type ImageStyleProps = SharedStyleProps & ImageFilterStyle & {
  /** Paints every visible pixel of the image in this color and keeps its alpha, for example to color an icon. */
  tintColor?: ColorValue;
};

export type ImageProps = Omit<SharedViewProps, "children" | "style"> &
  PropertiesOf<ImageView, NativeView> & { style?: ImageStyleProps };

export const Image = registerView("Image", () => new ImageView(), {
  ...viewPropsSetters,
  layout(view, layout, previousLayout) {
    applyLayoutProps(view, layout, previousLayout);
    if (layout?.overflow === undefined && previousLayout?.overflow !== undefined) view.clipsToBounds = true;
  },
  style(view, style, previousStyle) {
    applyStyleProps(view, style, previousStyle, imageStylePropSetters);
  },
  image(view, propValue) {
    view.image = propValue;
  },
  recyclingKey(view, propValue) {
    view.recyclingKey = propValue;
  },
  decodeSize(view, propValue) {
    view.decodeSize = propValue;
  },
  resizeMode(view, propValue) {
    view.resizeMode = propValue;
  },
});
