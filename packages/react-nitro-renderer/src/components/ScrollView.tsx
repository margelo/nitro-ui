import type { LayoutStyleProps } from "../types/LayoutStyleProps";
import { ScrollView as ScrollViewHybrid } from "../hybrids";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";
import type { ColorValue } from "../ColorValue";

export interface ScrollViewProps extends ViewProps<ColorValue> {}

const ScrollViewHostComponent = registerView(
  "ScrollView",
  () => new ScrollViewHybrid(),
  { ...viewPropsSetters },
);

const defaultLayout: LayoutStyleProps = {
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
