import type { ComponentType, RefAttributes } from "react";
import type { ReconcilerElementType } from "./types/ReactNitroReconcilerHostConfig";
import type { ViewDefinitionMap, ViewPropsMap } from "./types/ViewPropsUpdater";

type ViewFactoryMap = {
  [Type in ReconcilerElementType]: (
    props: ViewPropsMap[Type],
  ) => ViewDefinitionMap[Type]["view"];
};

type ViewPropSetterMap = {
  [Type in ReconcilerElementType]: {
    [PropName in keyof ViewPropsMap[Type]]: (
      view: ViewDefinitionMap[Type]["view"],
      propValue: ViewPropsMap[Type][PropName],
    ) => void;
  };
};

export const viewRegistry: {
  factories: Partial<ViewFactoryMap>;
  propSetters: {
    [Type in ReconcilerElementType]?: Partial<ViewPropSetterMap[Type]>;
  };
} = {
  factories: {},
  propSetters: {},
};

type HostComponent<Type extends ReconcilerElementType> = ComponentType<
  ViewPropsMap[Type] & RefAttributes<ViewDefinitionMap[Type]["view"]>
>;

// Type gymnastics for handling inheritable view types and prop setters
type InheritableViewType<Type extends ReconcilerElementType> = Exclude<
  {
    [Base in ReconcilerElementType]: ViewDefinitionMap[Type] extends ViewDefinitionMap[Base]
      ? Base
      : never;
  }[ReconcilerElementType],
  Type
>;
type InheritingPropSetters<
  Type extends ReconcilerElementType,
  Base extends ReconcilerElementType,
> = Omit<ViewPropSetterMap[Type], keyof ViewPropsMap[Base]> &
  Partial<ViewPropSetterMap[Type]>;

// Simple case: register a view without inheriting props from another view
export function registerView<Type extends ReconcilerElementType>(
  type: Type,
  factory: ViewFactoryMap[NoInfer<Type>],
  propSetters?: ViewPropSetterMap[NoInfer<Type>],
): HostComponent<Type>;

// Case: register a view that inherits props from another view (commonly inheriting from "View")
export function registerView<
  Type extends ReconcilerElementType,
  Base extends InheritableViewType<NoInfer<Type>>,
>(
  type: Type,
  factory: ViewFactoryMap[NoInfer<Type>],
  propSetters: InheritingPropSetters<NoInfer<Type>, NoInfer<Base>> | undefined,
  inheritingPropsFrom: Base,
): HostComponent<Type>;

// Actual implementation of registerView:
export function registerView<Type extends ReconcilerElementType>(
  type: Type,
  factory: ViewFactoryMap[Type],
  propSetters?: Partial<ViewPropSetterMap[Type]>,
  inheritingPropsFrom?: ReconcilerElementType,
): HostComponent<Type> {
  let registeredPropSetters = propSetters;

  if (inheritingPropsFrom != null) {
    const inheritedFactory = viewRegistry.factories[inheritingPropsFrom];
    if (inheritedFactory == null) {
      throw new Error(`For registerView(${type}) you tried to inherit from "${inheritingPropsFrom}", but for that type registerView() has not been called yet.`);
    }

    const inheritedPropSetters = viewRegistry.propSetters[inheritingPropsFrom];
    registeredPropSetters = Object.assign(
      {},
      inheritedPropSetters,
      registeredPropSetters,
    );
  }

  viewRegistry.factories[type] = factory;
  if (registeredPropSetters != null) {
    viewRegistry.propSetters[type] = registeredPropSetters;
  }

  // the react-reconciler actually takes a plain string for host components, so this type quirk is expected
  return type as unknown as HostComponent<Type>;
}
