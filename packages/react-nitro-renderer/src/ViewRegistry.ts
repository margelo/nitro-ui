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

type InternalProps = "frame" | "yogaNodePtr";

type HostProps<AnyView extends View> =
  // - omit everything from a hybrid object itself in the props
  Omit<
    // - props exposed to react should only be the hybrid object's properties
    PropertiesOnly<AnyView>,
    keyof HybridObject<{}> | InternalProps
  >;

export const viewRegistry: Partial<
  Record<ReconcilerElementType, (props: ReconcilerProps) => View>
> = {};
export const propSetterRegistry: Record<
  string,
  Record<string, (view: View, propValue: unknown) => void>
> = {};

type HostComponent<AnyView extends View, Props> = ComponentType<
  HostProps<Props> & RefAttributes<AnyView>
>;

// TODO: if HybridView == View, no omit, implement base prop setters
export function registerView<HybridView extends View, Props = Omit<HostProps<HybridView>, keyof HostProps<View>>>(
  type: ReconcilerElementType,
  factory: (props: Props) => HybridView,
  propSetters?: {
    [PropName in keyof Props]: (
      view: HybridView,
      propValue: Props[PropName],
    ) => void;
  },
): HostComponent<HybridView, Props> {
  viewRegistry[type] = factory as unknown as (props: ReconcilerProps) => View;
  if (propSetters != null) {
    // TODO(PR): is this fixable without breaking a leg?
    propSetterRegistry[type] = propSetters;
  }

  return type as unknown as HostComponent<HybridView, Props>;
}
