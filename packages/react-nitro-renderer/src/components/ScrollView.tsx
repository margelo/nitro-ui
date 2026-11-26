import type { YogaStyleProps } from "../types/YogaStyleProps";
import { ScrollView as ScrollViewHybrid } from "../hybrids";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";
import type { ColorValue } from "../ColorValue";

export interface ScrollViewProps extends ViewProps<ColorValue> {
  /** A tap on an editor or a button keeps its normal behavior. Defaults to leaving the keyboard open. */
  keyboardShouldPersistTaps?: 'always' | 'handled';
}

const ScrollViewHostComponent = registerView(
  "ScrollView",
  () => new ScrollViewHybrid(),
  {
    ...viewPropsSetters,
    keyboardShouldPersistTaps(view, policy) {
      view.dismissKeyboardOnUnhandledTap = policy === 'handled';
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
