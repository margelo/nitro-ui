export interface LayoutStyleProps {
  /** Defaults to relative. Absolute positioning removes the view from flex flow. */
  position?: "static" | "relative" | "absolute";
  /** Top offset in points. Removing it clears the offset. */
  top?: number;
  /** Right offset in points. Removing it clears the offset. */
  right?: number;
  /** Bottom offset in points. Removing it clears the offset. */
  bottom?: number;
  /** Left offset in points. Removing it clears the offset. */
  left?: number;
  flex?: number;
  flexDirection?: "column" | "column-reverse" | "row" | "row-reverse";
  flexWrap?: "nowrap" | "wrap" | "wrap-reverse";
  gap?: number;
  rowGap?: number;
  columnGap?: number;
  flexShrink?: number;
  flexGrow?: number;
  justifyContent?:
    | "flex-start"
    | "flex-end"
    | "center"
    | "space-between"
    | "space-around"
    | "space-evenly";
  alignItems?: "flex-start" | "flex-end" | "center" | "stretch" | "baseline";
  alignSelf?:
    | "auto"
    | "flex-start"
    | "flex-end"
    | "center"
    | "stretch"
    | "baseline";
  width?: number;
  height?: number;
  /** Width divided by height when one dimension is automatic. */
  aspectRatio?: number;
  minWidth?: number;
  /** A point limit or a percentage of the containing block's width. */
  maxWidth?: number | `${number}%`;
  minHeight?: number;
  maxHeight?: number;
  margin?: "auto" | number;
  marginHorizontal?: "auto" | number;
  marginVertical?: "auto" | number;
  marginTop?: "auto" | number;
  marginBottom?: "auto" | number;
  marginLeft?: "auto" | number;
  marginRight?: "auto" | number;
  padding?: number;
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingHorizontal?: number;
  paddingVertical?: number;
  overflow?: "visible" | "hidden" | "scroll";
  borderWidth?: number;
}
