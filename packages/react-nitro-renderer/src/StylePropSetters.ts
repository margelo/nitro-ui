import type { ViewProps } from "./components/View";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";

type StyleProps = NonNullable<ViewProps["style"]>;
type StylePropSetter = (view: View, props: StyleProps) => void;

const StrictMap: StrictMap<keyof StyleProps, StylePropSetter> = Map;

export const DEFAULTS = {
  cornerRadius: 0,
  borderRadiusCurve: "circular",
} as const;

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
    "cornerRadius",
    (view, props) => {
      view.cornerRadius = props.cornerRadius ?? DEFAULTS.cornerRadius;
    },
  ],
  [
    "maskedCorners",
    (view, props) => {
      view.maskedCorners = props.maskedCorners ?? [
        "topLeft",
        "topRight",
        "bottomLeft",
        "bottomRight",
      ];
    },
  ],
  [
    "borderRadiusCurve",
    (view, props) => {
      view.borderRadiusCurve = props.borderRadiusCurve ?? DEFAULTS.borderRadiusCurve;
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
