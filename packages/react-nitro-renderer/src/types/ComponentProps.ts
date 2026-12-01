import type { ReactNode } from "react";
import type { ColorValue } from "../ColorValue";
import type { ListDataSource, ListItem } from "../components/List/ListDataSource";
import type { RefreshControl } from "../components/RefreshControl";
import type { EdgeInsets } from "../specs/EdgeInsets";
import type { DropShadowOptions, ImageView } from "../specs/Image/ImageView.nitro";
import type { Label } from "../specs/Label.nitro";
import type { ContentInsetAdjustmentBehavior } from "../specs/ScrollView.nitro";
import type { View as NativeView } from "../specs/View.nitro";
import type { FontAsset } from "./FontAsset";
import type { PropertiesOf } from "./PropertiesOf";
import type { SharedStyleProps, SharedViewProps } from "./ViewProps";

/** Content and typography options for {@linkcode Text}. */
export type TextProps = Omit<SharedViewProps, "children"> &
  Partial<Pick<Label,
    "text" | "fontSize" | "fontWeight" |
    "lineHeight" | "textAlign" | "numberOfLines" | "ellipsizeMode"
  >> & {
    /** Text color. Defaults to opaque black. */
    color?: ColorValue;
    children?: string | string[];
    /** Font face imported from a .ttf or .otf file. Omit to use the system font. */
    font?: FontAsset;
  };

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

export interface ScrollViewProps extends SharedViewProps {
  /** Shows the vertical scroll indicator. Defaults to true; removing the prop restores it. */
  showsVerticalScrollIndicator?: boolean;
  /** Shows the horizontal scroll indicator. Defaults to true; removing the prop restores it. */
  showsHorizontalScrollIndicator?: boolean;
  /**
   * How iOS adds safe-area insets to the scrollable area. Defaults to `automatic`.
   * Use `never` when the content already pads for the safe area. Android ignores it.
   */
  contentInsetAdjustmentBehavior?: ContentInsetAdjustmentBehavior;
}

export interface ScrollViewContentProps extends SharedViewProps {}

/** Content, layout, and alpha mask for {@linkcode MaskedView}. */
export type MaskedViewProps = SharedViewProps & {
  /** The mask's alpha controls content visibility. Its colors are ignored. */
  maskElement: ReactNode
}

/** Renderers for {@linkcode List}. Component state belongs to the recycled cell. */
export type ListRenderers<Types> = {
  [Type in keyof Types & string]: (info: { item: ListItem<Types, Type>; index: number }) => ReactNode
}

/** Props for a self-sizing native {@linkcode List}. */
export interface ListProps<Types> extends Omit<SharedViewProps, 'children'> {
  /**
   * Borrowed by the list. Unmounting unsubscribes without releasing the source.
   * Changing its identity resets the scroll position and cell state.
   */
  dataSource: ListDataSource<Types>
  /**
   * Keeps this row aligned in the padded viewport until the user drags.
   * Alignment runs from 0 (leading edge, the default) to 1 (trailing edge).
   * 0.5 centers the row. The list clamps the result to its scrollable range.
   * The row may arrive in a later snapshot. Changing the key, type or alignment
   * requests a new anchor. Removing the prop cancels it.
   */
  anchorItem?: Pick<ListItem<Types>, 'type' | 'key'> & { alignment?: number }
  /** Renders each item type using its corresponding payload type. */
  renderers: ListRenderers<Types>
  /**
   * Scrolls horizontally when true and vertically by default. Cells fill the
   * available space on the cross axis and size to their content on the scroll axis.
   * Set an item's width or height to override that dimension. Changing the axis
   * resets the scroll position and cell state.
   */
  horizontal?: boolean
  /**
   * Initial size of an unmeasured item along the scroll axis, in points.
   * Supply a positive, finite number. iOS defaults to 44 points.
   * This hint is used by iOS Flow Layout.
   */
  estimatedItemSize?: number
  /**
   * Space inside the scrolling content, in points. Edges must be finite and non-negative.
   * Missing edges default to zero. Include safe-area insets here if the list extends into them.
   */
  contentPadding?: Partial<EdgeInsets>
  /** Enables native pull-to-refresh on vertical lists. Removing it disables the gesture. */
  refreshControl?: RefreshControl
  /** Shows the vertical scroll indicator. Defaults to true; removing the prop restores it. */
  showsVerticalScrollIndicator?: boolean
  /** Shows the horizontal scroll indicator. Defaults to true; removing the prop restores it. */
  showsHorizontalScrollIndicator?: boolean
}
