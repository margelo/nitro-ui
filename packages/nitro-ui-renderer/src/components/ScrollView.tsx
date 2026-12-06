import { useImperativeHandle, type RefAttributes } from "react";
import type { ScrollEvent } from "../specs/ScrollEvent";
import { useOnScroll } from "../hooks/useOnScroll";
import type { LayoutStyleProps } from "../types/LayoutStyleProps";
import { ScrollView as ScrollViewHybrid } from "../hybrids";
import type { ContentInsetAdjustmentBehavior } from "../specs/ScrollView.nitro";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { SharedViewProps } from "./View";

export type { ContentInsetAdjustmentBehavior };

export interface ScrollViewProps extends SharedViewProps, RefAttributes<ScrollViewHybrid> {
  /** Called when the native content offset changes. */
  onScroll?: (event: ScrollEvent) => void;
  /** Shows the vertical scroll indicator. Defaults to true; removing the prop restores it. */
  showsVerticalScrollIndicator?: boolean;
  /** Shows the horizontal scroll indicator. Defaults to true; removing the prop restores it. */
  showsHorizontalScrollIndicator?: boolean;
  /**
   * How iOS adds safe-area insets to the scrollable area. Defaults to `automatic`.
   * Use `never` when the content already pads for the safe area. Android ignores it.
   */
  contentInsetAdjustmentBehavior?: ContentInsetAdjustmentBehavior;
  /** Bounces vertically on iOS even when the content is shorter than the view. Defaults to false. Android ignores it. */
  alwaysBounceVertical?: boolean;
  /** Bounces horizontally on iOS even when the content is narrower than the view. Defaults to false. Android ignores it. */
  alwaysBounceHorizontal?: boolean;
  /**
   * Lets this view scroll before a scrolling parent, such as a modal sheet, takes over the drag.
   * Android only. iOS ignores it. Defaults to false.
   */
  isNestedScrollingEnabled?: boolean;
}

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
    alwaysBounceVertical(view, propValue) {
      view.alwaysBounceVertical = propValue ?? false;
    },
    alwaysBounceHorizontal(view, propValue) {
      view.alwaysBounceHorizontal = propValue ?? false;
    },
    isNestedScrollingEnabled(view, propValue) {
      view.isNestedScrollingEnabled = propValue;
    },
  },
);

const defaultLayout: LayoutStyleProps = {
  // w/o this the scroll view view would equal content size, which would prevent it from scrolling
  flex: 1,
  overflow: "scroll",
};
export function ScrollView({ layout, onScroll, ref, ...props }: ScrollViewProps) {
  const nativeRef = useOnScroll<ScrollViewHybrid>(onScroll);
  useImperativeHandle(ref, () => {
    const view = nativeRef.current;
    if (view === null) throw new Error("ScrollView native view is not mounted.");
    return view;
  }, [nativeRef]);
  return (
    <ScrollViewHostComponent
      ref={nativeRef}
      layout={{
        ...defaultLayout,
        ...layout,
      }}
      {...props}
    />
  );
}
