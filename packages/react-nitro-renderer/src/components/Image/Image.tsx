import { ImageView } from "../../specs/Image/ImageView.nitro";
import { viewPropsSetters } from "../../ViewPropSetters";
import { registerView } from "../../ViewRegistry";
import { applyStyleProps, imageStylePropSetters } from "../../StylePropSetters";

export type { DropShadow, ImageFilterStyle, ImageProps, ImageStyleProps } from "../../types/ComponentProps";

export const Image = registerView("Image", () => new ImageView(), {
  ...viewPropsSetters,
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
