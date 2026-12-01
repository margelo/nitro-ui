import type { LayoutStyleProps } from "../types/LayoutStyleProps";
import { ScrollView as ScrollViewHybrid } from "../hybrids";
import type { ContentInsetAdjustmentBehavior } from "../specs/ScrollView.nitro";
import type { ScrollViewProps } from "../types/ComponentProps";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";

export type { ContentInsetAdjustmentBehavior, ScrollViewProps };

const ScrollViewHostComponent = registerView(
  "ScrollView",
  () => new ScrollViewHybrid(),
  {
    ...viewPropsSetters,
    showsVerticalScrollIndicator(view, propValue) {
      view.showsVerticalScrollIndicator = propValue ?? true;
    },
    showsHorizontalScrollIndicator(view, propValue) {
      view.showsHorizontalScrollIndicator = propValue ?? true;
    },
    contentInsetAdjustmentBehavior(view, propValue) {
      view.contentInsetAdjustmentBehavior = propValue ?? "automatic";
    },
  },
);

const defaultLayout: LayoutStyleProps = {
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
