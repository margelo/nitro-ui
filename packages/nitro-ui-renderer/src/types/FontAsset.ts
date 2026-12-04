declare const fontAssetBrand: unique symbol

/** A bundled font face obtained by importing a .ttf or .otf file. */
export type FontAsset = string & { readonly [fontAssetBrand]: true }
