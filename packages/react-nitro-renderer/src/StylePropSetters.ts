import type { LinearGradientBackground, StyleProps } from "./components/View";
import type { ContainerView } from "./specs/ContainerView.nitro";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";
import { groupPropSetter } from "./PropSetter";
import { arePropArraysEqual } from "./utils/arePropArraysEqual";
import { processColor, type ColorValue } from "./ColorValue";

type SharedStyleKey = Exclude<keyof StyleProps, "background">;
type StylePropSetter<TView extends View, Background = ColorValue | LinearGradientBackground> = (
  view: TView,
  props: StyleProps<Background>,
  propName: keyof StyleProps,
  previousProps?: StyleProps<Background>,
) => void;

const StrictMap: StrictMap<SharedStyleKey, StylePropSetter<View>> = Map;

const emptyStyleProps: StyleProps<never> = {};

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

const sharedStylePropSetters = new StrictMap([
  [
    "opacity",
    (view, props) => {
      view.opacity = props.opacity ?? DEFAULTS.opacity;
    },
  ],
  [
    "borderColor",
    (view, props) => {
      view.setBorderColor(props.borderColor === undefined ? undefined : processColor(props.borderColor));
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

export const stylePropSetters = new Map<keyof StyleProps, StylePropSetter<View, ColorValue>>(sharedStylePropSetters);
stylePropSetters.set("background", (view, props) => {
  view.setBackgroundColor(props.background === undefined ? undefined : processColor(props.background));
});

export const containerStylePropSetters = new Map<keyof StyleProps, StylePropSetter<ContainerView>>(
  sharedStylePropSetters,
);
containerStylePropSetters.set("background", (view, props, _, previousProps) => {
  const background = props.background;
  if (typeof background === "number" || typeof background === "string" || background === undefined) {
    view.setBackgroundColor(background === undefined ? undefined : processColor(background));
    return;
  }
  const previous = previousProps?.background;
  if (previous !== undefined && typeof previous === "object") {
    const sameGradient = areGradientsEqual(background, previous);
    if (sameGradient) {
      return;
    }
  }
  view.setBackgroundGradient({ ...background, colors: background.colors.map(processColor) });
});

function areGradientsEqual(gradient: LinearGradientBackground, previous: LinearGradientBackground): boolean {
  const sameDirection = gradient.start?.x === previous.start?.x &&
    gradient.start?.y === previous.start?.y &&
    gradient.end?.x === previous.end?.x &&
    gradient.end?.y === previous.end?.y;
  if (sameDirection === false) {
    return false;
  }
  const sameColors = gradient.colors === previous.colors || arePropArraysEqual(gradient.colors, previous.colors);
  if (sameColors === false) {
    return false;
  }
  const locations = gradient.locations;
  const previousLocations = previous.locations;
  if (locations === previousLocations) {
    return true;
  }
  if (locations === undefined || previousLocations === undefined) {
    return false;
  }
  return arePropArraysEqual(locations, previousLocations);
}

export function applyStyleProps<TView extends View, Background>(
  view: TView,
  props: StyleProps<Background> | undefined,
  previousProps: StyleProps<Background> | undefined,
  setters: ReadonlyMap<keyof StyleProps, StylePropSetter<TView, Background>>,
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
    const setter = setters.get(key);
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
    const setter = setters.get(key);
    if (setter === undefined) {
      continue;
    }
    // we always pass the full style object
    // in this case the prop exists on the previousProps but not in nextProps, so the read here will be "undefined"
    setter(view, nextProps, key, previousProps);
  }
}
