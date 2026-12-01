import { ScrollViewContent as ScrollViewContentHybrid } from "../hybrids";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";

export type { ScrollViewContentProps } from "../types/ComponentProps";

export const ScrollViewContent = registerView(
  "ScrollViewContent",
  () => new ScrollViewContentHybrid(),
  viewPropsSetters,
);
