// Reads images and fonts as app bundles package them, for app.json plugins that package assets their own way.
export type { ImageAsset, ImageScale, ImageVariant } from './ImageAsset'
export type { NativeAsset } from './NativeAsset'
export { isNativeAsset, readNativeAsset } from './readNativeAsset'
