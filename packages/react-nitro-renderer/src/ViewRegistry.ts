import type { ComponentType, RefAttributes } from "react";
import type { ReconcilerProps } from "./types/shared";
import type { View } from "./specs/View.nitro";
import type { HybridObject } from "nitro-modules";

// Strips an object of all it's methods, only keeps properties
type PropertiesOnly<T> = {
  [K in keyof T as NonNullable<T[K]> extends (...args: any[]) => any
    ? never
    : K]: T[K];
};

export interface YogaStyleProps {
  flex?: number;
  flexDirection?: "row" | "column";
  justifyContent?:
    | "flex-start"
    | "flex-end"
    | "center"
    | "space-between"
    | "space-around";
  alignItems?: "flex-start" | "flex-end" | "center" | "stretch";
  alignSelf?: "flex-start" | "flex-end" | "center" | "stretch";
  position?: "relative" | "absolute";
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
  margin?: number;
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  padding?: number;
  marginLeft?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  width?: number | "auto" | `${number}%`;
  height?: number | "auto" | `${number}%`;
  minWidth?: number | "auto" | `${number}%`;
  minHeight?: number | "auto" | `${number}%`;
  maxWidth?: number | "auto" | `${number}%`;
  maxHeight?: number | "auto" | `${number}%`;
}

export const yogaStylePropKeys = new Set([
  "flex",
  "flexDirection",
  "justifyContent",
  "alignItems",
  "alignSelf",
  "position",
  "top",
  "right",
  "bottom",
  "left",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "width",
  "height",
  "minWidth",
  "minHeight",
  "maxWidth",
  "maxHeight",
]);

type HostComponent<HybridView extends View> = ComponentType<
  // - omit everything from a hybrid object itself in the props
  Omit<
    // - props exposed to react should only be the hybrid object's properties
    PropertiesOnly<HybridView>,
    keyof HybridObject<{}>
  > &
    YogaStyleProps &
    // The ref is basically the hybrid object
    RefAttributes<HybridView>
>;

export const viewRegistry: Record<string, (props: ReconcilerProps) => View> =
  {};

export function registerView<HybridView extends View>(
  type: string,
  factory: (props: ReconcilerProps) => HybridView,
): HostComponent<HybridView> {
  viewRegistry[type] = factory;

  return type as unknown as HostComponent<HybridView>;
}
