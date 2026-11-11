import { ScrollViewContent as ScrollViewContentHybrid } from "../hybrids";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";

export interface ScrollViewContentProps extends ViewProps<number> {}

export const ScrollViewContent = registerView(
  "ScrollViewContent",
  () => new ScrollViewContentHybrid(),
  viewPropsSetters,
);
