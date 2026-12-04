import { ScrollViewContent as ScrollViewContentHybrid } from "../hybrids";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { SharedViewProps } from "./View";

export interface ScrollViewContentProps extends SharedViewProps {}

export const ScrollViewContent = registerView(
  "ScrollViewContent",
  () => new ScrollViewContentHybrid(),
  viewPropsSetters,
);
