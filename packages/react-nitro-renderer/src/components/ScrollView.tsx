import type { YogaStyleProps } from "../types/YogaStyleProps";
import { ScrollView as ScrollViewHybrid } from "../hybrids";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";

/** Props for {@linkcode ScrollView}. */
export interface ScrollViewProps extends ViewProps {
  /**
   * Smoothly follows the bottom as content grows or the viewport changes size.
   * Dragging pauses following. Releasing within 44 points of the bottom resumes it.
   * Enabling this scrolls to the bottom. Respects Reduce Motion.
   * @default false
   */
  followBottom?: boolean;
}

const ScrollViewHostComponent = registerView(
  "ScrollView",
  () => new ScrollViewHybrid(),
  {
    ...viewPropsSetters,
    followBottom: (view, value) => {
      view.followBottom = value ?? false;
    },
  },
);

const defaultLayout: YogaStyleProps = {
  // w/o this the scroll view view would equal content size, which would prevent it from scrolling
  flex: 1,
  overflow: "hidden",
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
