import type { View as NativeView } from "../specs/View.nitro";
import type { Label } from "../specs/Label.nitro";
import type { ViewProps } from "../components/View";
import type { TextProps } from "../components/Text";

/** Each host name determines its native view and _public_ props. */
export interface ViewDefinitionMap {
  View: { view: NativeView; props: ViewProps };
  Text: { view: Label; props: TextProps };
}

export type ViewPropsMap = {
  [Type in keyof ViewDefinitionMap]: ViewDefinitionMap[Type]["props"];
};

export type ViewPropsUpdateArgs = {
  [K in keyof ViewPropsMap]: [
    view: ViewDefinitionMap[K]["view"],
    type: K,
    props: ViewPropsMap[K],
  ];
}[keyof ViewPropsMap];

export type ViewPropsUpdater = (...args: ViewPropsUpdateArgs) => void;
