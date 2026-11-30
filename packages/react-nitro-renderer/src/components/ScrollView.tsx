import { useImperativeHandle, type RefAttributes } from "react";
import type { ScrollEvent } from "../specs/ScrollEvent";
import { useOnScroll } from "../hooks/useOnScroll";
import type { LayoutStyleProps } from "../types/LayoutStyleProps";
import { ScrollView as ScrollViewHybrid } from "../hybrids";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { SharedViewProps } from "./View";

export interface ScrollViewProps extends SharedViewProps, RefAttributes<ScrollViewHybrid> {
  /** Called when the native content offset changes. */
  onScroll?: (event: ScrollEvent) => void;
}

const ScrollViewHostComponent = registerView(
  "ScrollView",
  () => new ScrollViewHybrid(),
  { ...viewPropsSetters },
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
