import type { StyleProps } from "./components/View";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";
import { groupPropSetter, type PropSetter } from "./PropSetter";
import { arePropArraysEqual } from "./utils/arePropArraysEqual";

type StylePropSetter = PropSetter<View, StyleProps>;

const StrictMap: StrictMap<keyof StyleProps, StylePropSetter> = Map;

const emptyStyleProps: StyleProps = {};

const translationPropSetter = groupPropSetter<View, StyleProps>(
  ["translateX", "translateY", "translateZ"],
  (view, props) => {
    const translateX = props.translateX ?? 0;
    const translateY = props.translateY ?? 0;
    const translateZ = props.translateZ ?? 0;
    view.setTranslation(translateX, translateY, translateZ);
  },
);

const scalePropSetter = groupPropSetter<View, StyleProps>(
  ["scale", "scaleX", "scaleY", "scaleZ"],
  (view, props) => {
    const scale = props.scale ?? 1;
    const scaleX = props.scaleX ?? scale;
    const scaleY = props.scaleY ?? scale;
    const scaleZ = props.scaleZ ?? scale;
    view.setScale(scaleX, scaleY, scaleZ);
  },
);

export const DEFAULTS = {
  opacity: 1,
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
    "opacity",
    (view, props) => {
      view.opacity = props.opacity ?? DEFAULTS.opacity;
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
  ["translateX", translationPropSetter],
  ["translateY", translationPropSetter],
  ["translateZ", translationPropSetter],
  ["scale", scalePropSetter],
  ["scaleX", scalePropSetter],
  ["scaleY", scalePropSetter],
  ["scaleZ", scalePropSetter],
]);

export function applyStyleProps(
  view: View,
  props: StyleProps | undefined,
  previousProps?: StyleProps,
): void {
  if (props === previousProps) {
    return;
  }
  const nextProps = props ?? emptyStyleProps;
  let key: keyof StyleProps;
  // A performance benchmark showed that Hermes favored scanning present keys
  // over Object.keys() allocations or checking every supported prop.
  for (key in nextProps) {
    const value = nextProps[key];
    const previousValue = previousProps?.[key];
    if (value === previousValue) {
      continue;
    }
    const isArray = Array.isArray(value);
    const wasArray = Array.isArray(previousValue);
    if (isArray && wasArray) {
      const sameArray = arePropArraysEqual(value, previousValue);
      if (sameArray) {
        continue;
      }
    }
    const setter = stylePropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    setter(view, nextProps, key, previousProps);
  }

  // Apply removed style prop values next:
  if (previousProps == null) {
    return;
  }
  for (key in previousProps) {
    if (key in nextProps || previousProps[key] === undefined) {
      continue;
    }
    const setter = stylePropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    // we always pass the full style object
    // in this case the prop exists on the previousProps but not in nextProps, so the read here will be "undefined"
    setter(view, nextProps, key, previousProps);
  }
}
