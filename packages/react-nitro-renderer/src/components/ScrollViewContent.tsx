import { ScrollViewContent as ScrollViewContentHybrid } from "../hybrids";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";
import type { ColorValue } from "../ColorValue";

export interface ScrollViewContentProps extends ViewProps<ColorValue> {}

export const ScrollViewContent = registerView(
  "ScrollViewContent",
  () => new ScrollViewContentHybrid(),
  viewPropsSetters,
);
