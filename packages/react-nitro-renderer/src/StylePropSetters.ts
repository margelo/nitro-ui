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
    "borderColor",
    (view, props) => {
      view.setBorderColor(props.borderColor);
    },
  ],
  [
    "borderRadius",
    (view, props) => {
      view.borderRadiusTopLeft = props.borderRadius ?? 0;
      view.borderRadiusTopRight = props.borderRadius ?? 0;
      view.borderRadiusBottomLeft = props.borderRadius ?? 0;
      view.borderRadiusBottomRight = props.borderRadius ?? 0;
    },
  ],
  [
    "borderRadiusTopLeft",
    (view, props) => {
      view.borderRadiusTopLeft = props.borderRadiusTopLeft ?? 0;
    },
  ],
  [
    "borderRadiusTopRight",
    (view, props) => {
      view.borderRadiusTopRight = props.borderRadiusTopRight ?? 0;
    },
  ],
  [
    "borderRadiusBottomLeft",
    (view, props) => {
      view.borderRadiusBottomLeft = props.borderRadiusBottomLeft ?? 0;
    },
  ],
  [
    "borderRadiusBottomRight",
    (view, props) => {
      view.borderRadiusBottomRight = props.borderRadiusBottomRight ?? 0;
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
