export interface YogaStyleProps {
  flex?: number;
  flexDirection?: "column" | "column-reverse" | "row" | "row-reverse";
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
  margin?: "auto" | number;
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
