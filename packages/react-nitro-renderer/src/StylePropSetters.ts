import type { ViewProps } from "./components/View";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";

type StyleProps = NonNullable<ViewProps["style"]>;
type StylePropSetter = (view: View, props: StyleProps) => void;

const StrictMap: StrictMap<keyof StyleProps, StylePropSetter> = Map;

const emptyStyleProps: StyleProps = {};

export const DEFAULTS = {
  cornerRadius: 0,
  cornerCurve: "circular",
} as const;

export const stylePropSetters = new StrictMap([
  [
    "backgroundColor",
    (view, props) => {
      const backgroundColor = props.backgroundColor;
      if (backgroundColor == null) {
        // TODO: Allow clearing backgroundColor when the prop is removed.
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
    "cornerCurve",
    (view, props) => {
      view.cornerCurve = props.cornerCurve ?? DEFAULTS.cornerCurve;
    },
  ],
]);

export function applyStyleProps(
  view: View,
  props: StyleProps | undefined,
  previousProps?: StyleProps,
): void {
  const nextProps = props ?? emptyStyleProps;
  let key: keyof StyleProps;
  // Apply new style prop values first:
  for (key in nextProps) {
    const setter = stylePropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    setter(view, nextProps);
  }

  // Apply removed style prop values next:
  if (previousProps == null) {
    return;
  }
  for (key in previousProps) {
    if (key in nextProps) {
      continue;
    }
    const setter = stylePropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    // we always pass the full style object
    // in this case the prop exists on the previousProps but not in nextProps, so the read here will be "undefined"
    setter(view, nextProps);
  }
}
