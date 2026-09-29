import type { YogaStyleProps } from "../types/YogaStyleProps";
import { uiManager } from "../UIManager";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";

export interface ScrollViewContentProps extends ViewProps {}

const ScrollViewContentHostComponent = registerView(
  "ScrollViewContent",
  () => uiManager.createScrollViewContent(),
  viewPropsSetters,
);

const defaultLayout: YogaStyleProps = {
  flexShrink: 0,
  alignSelf: 'stretch',
}
export function ScrollViewContent({layout, ...props}: ScrollViewContentProps) {
  return (
    <ScrollViewContentHostComponent
      layout={{
        ...defaultLayout,
        ...layout,
      }}
      {...props}
    />
  );
}
