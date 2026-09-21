import type { ComponentType, RefAttributes } from "react";
import type { ReconcilerElementType, ReconcilerProps } from "./types/shared";
import type { View } from "./specs/View.nitro";
import type { HybridObject } from "nitro-modules";
import type { YogaStyleProps } from "./types/yogaProps";

// Strips an object of all it's methods, only keeps properties
type PropertiesOnly<T> = {
  [K in keyof T as NonNullable<T[K]> extends (...args: any[]) => any
    ? never
    : K]: T[K];
};

type InternalProps = "frame" | "yogaNodePtr"

type HostProps<HybridView extends View> =
  // - omit everything from a hybrid object itself in the props
  Omit<
    // - props exposed to react should only be the hybrid object's properties
    PropertiesOnly<HybridView>,
    keyof HybridObject<{}> | InternalProps
  > & YogaStyleProps;

type HostComponent<HybridView extends View> = ComponentType<
  HostProps<HybridView> & RefAttributes<HybridView>
>;

export const viewRegistry: Partial<
  Record<ReconcilerElementType, (props: ReconcilerProps) => View>
> = {};

export function registerView<HybridView extends View>(
  type: ReconcilerElementType,
  factory: (props: HostProps<HybridView>) => HybridView,
): HostComponent<HybridView> {
  // The registry stores heterogeneous factories; React supplies the matching props.
  viewRegistry[type] = factory as unknown as (props: ReconcilerProps) => View;

  return type as unknown as HostComponent<HybridView>;
}
