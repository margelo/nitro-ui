import type { ViewProps } from "./components/View";
import type { View } from "./specs/View.nitro";

type StyleProps = NonNullable<ViewProps["style"]>;
type StylePropSetter = (view: View, props: StyleProps) => void;

export const stylePropSetters = new Map<keyof StyleProps, StylePropSetter>([
  [
    "backgroundColor",
    (view, props) => {
      const backgroundColor = props.backgroundColor;
      if (backgroundColor == null) {
        return;
      }
      view.setBackgroundColor(backgroundColor);
    },
  ],
]);

export function applyStyleProps(
  view: View,
  props: StyleProps | undefined,
): void {
  // TODO: Support unsetting styles when the style object is removed.
  if (props == null) {
    return;
  }
  let key: keyof StyleProps;
  for (key in props) {
    const setter = stylePropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    setter(view, props);
  }
}
