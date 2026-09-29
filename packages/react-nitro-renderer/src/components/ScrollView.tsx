import type { YogaStyleProps } from "../types/YogaStyleProps";
import { uiManager } from "../UIManager";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";

export interface ScrollViewProps extends ViewProps {}

const ScrollViewHostComponent = registerView(
  "ScrollView",
  () => uiManager.createScrollView(),
  { ...viewPropsSetters },
);

const defaultLayout: YogaStyleProps = {
  // w/o this the scroll view view would equal content size, which would prevent it from scrolling
  flex: 1,
  overflow: "scroll",
};
export function ScrollView({layout, ...props}: ScrollViewProps) {
  return (
    <ScrollViewHostComponent
      layout={{
        ...defaultLayout,
        ...layout,
      }}
      {...props}
    />
  );
}
