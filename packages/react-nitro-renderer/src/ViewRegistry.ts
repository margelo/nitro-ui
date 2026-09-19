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

/** Layout props implemented by the renderer's updatePropsOnView. */
export interface YogaStyleProps {
  flex?: number;
  flexDirection?: "column" | "column-reverse" | "row" | "row-reverse";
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
}

export const yogaStylePropKeys = new Set<keyof YogaStyleProps>([
  "flex",
  "flexDirection",
  "justifyContent",
  "alignItems",
  "alignSelf",
  "width",
  "height",
]);

type InternalProps = "frame" | "yogaNodePtr"

type HostComponent<HybridView extends View> = ComponentType<
  // - omit everything from a hybrid object itself in the props
  Omit<
    // - props exposed to react should only be the hybrid object's properties
    PropertiesOnly<HybridView>,
    keyof HybridObject<{}> | InternalProps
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
