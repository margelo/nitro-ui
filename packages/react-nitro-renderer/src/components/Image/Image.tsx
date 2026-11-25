import { ImageView } from "../../specs/Image/ImageView.nitro";
import type { View as NativeView } from "../../specs/View.nitro";
import type { PropertiesOf } from "../../types/PropertiesOf";
import { viewPropsSetters } from "../../ViewPropSetters";
import { registerView } from "../../ViewRegistry";
import type { ViewProps } from "../View";
import type { ColorValue } from "../../ColorValue";

export type ImageProps = Omit<ViewProps<ColorValue>, "children"> &
  PropertiesOf<ImageView, NativeView>;

export const Image = registerView("Image", () => new ImageView(), {
  ...viewPropsSetters,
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
