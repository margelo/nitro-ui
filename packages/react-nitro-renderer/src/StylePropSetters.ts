import type { ViewProps } from "./components/View";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";

type StyleProps = NonNullable<ViewProps["style"]>;
type StylePropSetter = (view: View, props: StyleProps) => void;

const StrictMap: StrictMap<keyof StyleProps, StylePropSetter> = Map;

export const stylePropSetters = new StrictMap([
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
  [
    'borderWidth',
    (view, props) => {
      view.borderWidth = props.borderWidth;
    },
  ],
  [
    'borderColor',
    (view, props) => {
      view.setBorderColor(props.borderColor);
    },
  ]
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
