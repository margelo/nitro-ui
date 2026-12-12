import type { ComponentType, RefAttributes } from "react";
import type { ReconcilerElementType } from "./types/NitroUIReconcilerHostConfig";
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
      previousPropValue?: ViewPropsMap[Type][PropName],
    ) => void;
  };
};

export type ViewPropSetters<Type extends ReconcilerElementType> = Partial<ViewPropSetterMap[Type]>;

export const viewRegistry: {
  factories: Partial<ViewFactoryMap>;
  propSetters: {
    [Type in ReconcilerElementType]?: ViewPropSetters<Type>;
  };
} = {
  factories: {},
  propSetters: {},
};

type HostComponent<Type extends ReconcilerElementType> = ComponentType<
  ViewPropsMap[Type] & RefAttributes<ViewDefinitionMap[Type]["view"]>
>;

export function registerView<Type extends ReconcilerElementType>(
  type: Type,
  factory: ViewFactoryMap[NoInfer<Type>],
  propSetters?: ViewPropSetters<NoInfer<Type>>,
): HostComponent<Type> {
  viewRegistry.factories[type] = factory;
  if (propSetters != null) {
    viewRegistry.propSetters[type] = propSetters;
  }

  // the react-reconciler actually takes a plain string for host components, so this type quirk is expected
  return type as unknown as HostComponent<Type>;
}
