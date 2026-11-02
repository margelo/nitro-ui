import { ImageView } from "../../specs/Image/ImageView.nitro";
import type { Image as NativeImage } from "../../specs/Image/Image.nitro";
import { ImageFactory } from "../../specs/Image/ImageFactory.nitro";
import { ImageLoader } from "../../specs/Image/ImageLoader.nitro";
import type { View as NativeView } from "../../specs/View.nitro";
import type { PropertiesOf } from "../../types/PropertiesOf";
import { viewPropsSetters } from "../../ViewPropSetters";
import { registerView } from "../../ViewRegistry";
import type { ViewProps } from "../View";
import type { ImageAsset } from "./ImageAsset";

/** Props for an {@linkcode Image}, including bundled image imports. */
export type ImageProps = Omit<ViewProps, "children"> &
  Omit<PropertiesOf<ImageView, NativeView>, "image"> & {
    /** An in-memory image, a loader, or a bundled image imported from a file. */
    image?: NativeImage | ImageLoader | ImageAsset;
  };

export const Image = registerView("Image", () => new ImageView(), {
  ...viewPropsSetters,
  image(view, propValue) {
    if (propValue !== undefined && "assetName" in propValue) {
      const name = propValue.assetName;
      const load = () => ImageFactory.loadFromResourcesAsync(name);
      const loader = new ImageLoader(load, true);
      view.image = loader;
    } else {
      view.image = propValue;
    }
  },
  recyclingKey(view, propValue) {
    view.recyclingKey = propValue;
  },
  resizeMode(view, propValue) {
    view.resizeMode = propValue;
  },
});
