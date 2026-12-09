import type { BoxShadow, LinearGradientBackground, StyleProps, SharedStyleProps } from "./components/View";
import type { BoxShadowOptions, ContainerView } from "./specs/ContainerView.nitro";
import type { ImageStyleProps } from "./components/Image/Image";
import type { DropShadowOptions, ImageView } from "./specs/Image/ImageView.nitro";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";
import { groupPropSetter, type PropSetter } from "./PropSetter";
import { arePropArraysEqual } from "./utils/arePropArraysEqual";
import { processColor } from "./ColorValue";
import { KeyboardBoundProp, keyboardLayoutBindingsOf, keyboardLayoutKey, keyboardResult, type KeyboardLayoutBinding, type KeyboardLayoutProps } from "./KeyboardLayoutBinding";

type CommonStyleProps = Omit<SharedStyleProps, "background">;
const StrictMap: StrictMap<keyof CommonStyleProps, PropSetter<View, CommonStyleProps, PropertyKey>> = Map;

const emptyStyleProps = {};

const translationPropSetter = groupPropSetter<View, CommonStyleProps>(
  ["translateX", "translateY", "translateZ"],
  (view, props) => {
    const translateX = props.translateX ?? 0;
    const translateY = props.translateY ?? 0;
    const translateZ = props.translateZ ?? 0;
    view.setTranslation(translateX, translateY, translateZ);
  },
);

const scalePropSetter = groupPropSetter<View, CommonStyleProps>(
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
  rotate: 0,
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
  [
    "rotate",
    (view, props) => {
      view.setRotation(props.rotate ?? DEFAULTS.rotate);
    },
  ],
]);

export const stylePropSetters = new Map<keyof SharedStyleProps, PropSetter<View, SharedStyleProps, PropertyKey>>(sharedStylePropSetters);
stylePropSetters.set("background", (view, props) => {
  view.setBackgroundColor(props.background === undefined ? undefined : processColor(props.background));
});

export const containerStylePropSetters = new Map<keyof StyleProps, PropSetter<ContainerView, StyleProps, PropertyKey>>(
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

function normalizeBoxShadow(shadow: BoxShadow): BoxShadowOptions {
  const color = processColor(shadow.color);
  return {
    offsetX: shadow.offsetX,
    offsetY: shadow.offsetY,
    blurRadius: shadow.blurRadius ?? 0,
    spreadDistance: shadow.spreadDistance ?? 0,
    color: color,
    inset: shadow.inset ?? false,
  };
}

// The style diff compares by identity, so an inline shadow list is new on every render.
// Compare the values here, like gradients, instead of converting them and crossing into native
// only for the native side to find them equal. Equal lists written differently (e.g. 'red' and
// 0xff0000ff) still reach native, which keeps its own equality check.
// The comparison is inlined and stops at the first difference: on Hermes, a helper call or
// every() made the comparison cost more than it saved when shadows change on every render.
const setBoxShadows: PropSetter<ContainerView, StyleProps, PropertyKey> = (view, props, key, previousProps) => {
  const shadows = props.boxShadow;
  const previous = previousProps?.boxShadow;
  if (shadows === undefined && previous === undefined) {
    return;
  }
  const renderer = props.androidBoxShadowRenderer;
  const rendererChanged = renderer !== previousProps?.androidBoxShadowRenderer;
  // When both styles change, the renderer style setter sends the final pair.
  if (rendererChanged && key === "boxShadow") {
    return;
  }
  if (rendererChanged === false && shadows !== undefined && previous !== undefined && shadows.length === previous.length) {
    let index = 0;
    for (; index < shadows.length; index++) {
      const shadow = shadows[index];
      const previousShadow = previous[index];
      if (shadow === undefined || previousShadow === undefined) {
        break;
      }
      if (shadow !== previousShadow && (
        shadow.color !== previousShadow.color ||
        shadow.offsetX !== previousShadow.offsetX ||
        shadow.offsetY !== previousShadow.offsetY ||
        shadow.blurRadius !== previousShadow.blurRadius ||
        shadow.spreadDistance !== previousShadow.spreadDistance ||
        shadow.inset !== previousShadow.inset
      )) {
        break;
      }
    }
    if (index === shadows.length) {
      return;
    }
  }
  const options = shadows?.map(normalizeBoxShadow) ?? [];
  const renderEffectOnAndroid = renderer === "renderEffect";
  view.setBoxShadows(options, renderEffectOnAndroid);
};
containerStylePropSetters.set("boxShadow", setBoxShadows);
containerStylePropSetters.set("androidBoxShadowRenderer", setBoxShadows);

export const imageStylePropSetters = new Map<keyof ImageStyleProps, PropSetter<ImageView, ImageStyleProps, PropertyKey>>(
  stylePropSetters,
);

imageStylePropSetters.set("filter", (view, props, _, previousProps) => {
  const filters = props.filter;
  const previous = previousProps?.filter;
  if (filters !== undefined && previous !== undefined && filters.length === previous.length) {
    let index = 0;
    for (; index < filters.length; index++) {
      const shadow = filters[index]?.dropShadow;
      const previousShadow = previous[index]?.dropShadow;
      if (shadow === undefined || previousShadow === undefined) {
        break;
      }
      if (shadow !== previousShadow && (
        shadow.color !== previousShadow.color ||
        shadow.offsetX !== previousShadow.offsetX ||
        shadow.offsetY !== previousShadow.offsetY ||
        shadow.standardDeviation !== previousShadow.standardDeviation
      )) {
        break;
      }
    }
    if (index === filters.length) {
      return;
    }
  }
  const shadows = props.filter?.map(({ dropShadow }): DropShadowOptions => {
    const color = processColor(dropShadow.color);
    return {
      offsetX: dropShadow.offsetX,
      offsetY: dropShadow.offsetY,
      standardDeviation: dropShadow.standardDeviation ?? 0,
      color: color,
    };
  }) ?? [];
  view.setDropShadows(shadows);
});

imageStylePropSetters.set("tintColor", (view, props) => {
  view.setTintColor(props.tintColor === undefined ? undefined : processColor(props.tintColor));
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

export function applyStyleProps<TView extends View, Props extends object>(
  view: TView,
  props: Props | undefined,
  previousProps: Props | undefined,
  setters: ReadonlyMap<keyof Props, PropSetter<TView, Partial<Props>>>,
): void {
  if (props === previousProps) {
    return;
  }
  // Props from useKeyboardLayout follow the keyboard, now or until this update.
  if ((props !== undefined && keyboardLayoutKey in props) || (previousProps !== undefined && keyboardLayoutKey in previousProps)) {
    applyKeyboardStyleProps(view, props, previousProps, setters);
    return;
  }
  applyStyle(view, props ?? emptyStyleProps, previousProps, setters);
}

/** The `style` of a view that carries keyboard layout bindings. */
class BoundStyle extends KeyboardBoundProp {
  readonly prop = "style";

  constructor(
    bindings: readonly KeyboardLayoutBinding[],
    /** Gives the view the style of the last render with a result on top. */
    public restyle: (result: KeyboardLayoutProps) => void,
    /** The result the view was last given. */
    public result: KeyboardLayoutProps,
  ) {
    super(bindings);
  }

  update(): boolean {
    const result = keyboardResult(this.bindings);
    this.restyle(result);
    this.result = result;
    return false;
  }
}

/**
 * Views whose style props carry keyboard layout bindings. The map holds a view weakly: React does not report a view of
 * a render that it discards, so nothing would take such a view out again.
 */
const boundStyles = new WeakMap<View, BoundStyle>();

function applyKeyboardStyleProps<TView extends View, Props extends object>(
  view: TView,
  props: Props | undefined,
  previousProps: Props | undefined,
  setters: ReadonlyMap<keyof Props, PropSetter<TView, Partial<Props>>>,
): void {
  const bindings = props === undefined ? [] : keyboardLayoutBindingsOf(props);
  const bound = boundStyles.get(view);
  // The keyboard may have changed the view since the last render.
  let shown: Partial<Props> | undefined = previousProps;
  if (bound !== undefined && previousProps !== undefined) {
    shown = { ...previousProps, ...bound.result };
  }
  if (props === undefined || bindings.length === 0) {
    detachKeyboardStyle(view);
    applyStyle(view, props ?? emptyStyleProps, shown, setters);
    return;
  }
  // The view is styled for where the keyboard is. It follows the keyboard from `followKeyboardStyle` on.
  const restyle = styleFollower(view, props, shown, setters);
  if (bound === undefined) {
    const added = new BoundStyle(bindings, restyle, {});
    boundStyles.set(view, added);
    added.update();
    return;
  }
  bound.bindings = bindings;
  bound.restyle = restyle;
  bound.update();
}

/**
 * Styles `view` for the keyboard from now on, if its `style` carries keyboard layout bindings. The renderer calls it
 * when React commits the view or an update of it.
 */
export function followKeyboardStyle(view: View): void {
  const bound = boundStyles.get(view);
  if (bound === undefined) {
    return;
  }
  // The keyboard may have moved between the render that created the view and its commit.
  if (bound.follow()) {
    bound.update();
  }
}

/** Gives `view` the rendered `style` with each result on top, starting from the style it shows. */
function styleFollower<TView extends View, Props extends object>(
  view: TView,
  style: Props,
  shown: Partial<Props> | undefined,
  setters: ReadonlyMap<keyof Props, PropSetter<TView, Partial<Props>>>,
): (result: KeyboardLayoutProps) => void {
  let applied = shown;
  return (result) => {
    // Layout keys in the result have no style setter.
    const next = { ...style, ...result };
    if (applyStyle(view, next, applied, setters)) {
      view.afterUpdate();
    }
    applied = next;
  };
}

/** Stops styling `view` for the keyboard. */
export function detachKeyboardStyle(view: View): void {
  const bound = boundStyles.get(view);
  if (bound === undefined) {
    return;
  }
  boundStyles.delete(view);
  bound.unfollow();
}

/** Applies the props of `nextProps` that differ from `previousProps`. Returns whether any did. */
function applyStyle<TView extends View, Props extends object>(
  view: TView,
  nextProps: Partial<Props>,
  previousProps: Partial<Props> | undefined,
  setters: ReadonlyMap<keyof Props, PropSetter<TView, Partial<Props>>>,
): boolean {
  let changed = false;
  let key: keyof Props;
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
    changed = true;
  }

  // Apply removed style prop values next:
  if (previousProps == null) {
    return changed;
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
    changed = true;
  }
  return changed;
}
