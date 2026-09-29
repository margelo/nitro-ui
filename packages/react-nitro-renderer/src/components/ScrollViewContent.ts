import { uiManager } from "../UIManager";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";

export interface ScrollViewContentProps extends ViewProps {}

export const ScrollViewContent = registerView(
  "ScrollViewContent",
  () => uiManager.createScrollViewContent(),
  viewPropsSetters,
);
