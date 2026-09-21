import type { ComponentPropsWithoutRef } from "react";
import type { View } from "../components/View";
import type { Text } from "../components/Text";
import type { View as NativeView } from "../specs/View.nitro";

/** Public Props map of the built-in components */
export interface ViewPropsMap {
  View: ComponentPropsWithoutRef<typeof View>;
  Text: ComponentPropsWithoutRef<typeof Text>;
}

export type ViewPropsUpdateArgs = {
  [K in keyof ViewPropsMap]: [view: NativeView, type: K, props: ViewPropsMap[K]];
}[keyof ViewPropsMap];

export type ViewPropsUpdater = (...args: ViewPropsUpdateArgs) => void;
