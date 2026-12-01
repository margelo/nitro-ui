import { useCallback, useImperativeHandle, useLayoutEffect, useReducer, useRef, type RefAttributes } from "react";
import { Switch as SwitchHybrid } from "../specs/Switch.nitro";
import type { Switch as NativeSwitch } from "../specs/Switch.nitro";
import { viewPropsSetters } from "../ViewPropSetters";
import { registerView } from "../ViewRegistry";
import { applyStyleProps, switchStylePropSetters } from "../StylePropSetters";
import type { ColorValue } from "../ColorValue";
import type { SharedStyleProps, SharedViewProps } from "./View";

export type SwitchStyleProps = SharedStyleProps & {
  /** Track color while the switch is on. Omit to use the platform color. */
  onTintColor?: ColorValue;
  /** Thumb color in both states. Omit to use the platform color. */
  thumbColor?: ColorValue;
};

/** Props for the internal Switch host. */
export type SwitchHostProps = Omit<SharedViewProps, "children" | "style"> & {
  value: boolean;
  disabled?: boolean;
  style?: SwitchStyleProps;
};

/** Props for the Switch component. The ref exposes the native {@linkcode NativeSwitch}. */
export type SwitchProps = SwitchHostProps & RefAttributes<NativeSwitch> & {
  /**
   * Called when the user toggles the switch. The switch is controlled:
   * it shows `value`, so update `value` here to keep the change.
   */
  onValueChange?: (value: boolean) => void;
};

const SwitchHost = registerView("Switch", () => new SwitchHybrid(), {
  ...viewPropsSetters,
  style(view, style, previousStyle) {
    applyStyleProps(view, style, previousStyle, switchStylePropSetters);
  },
  value(view, propValue) {
    view.value = propValue;
  },
  disabled(view, propValue) {
    view.isEnabled = propValue !== true;
  },
});

/**
 * A platform on/off switch: `UISwitch` on iOS and a Material switch on Android.
 * Layout uses the switch's natural size unless `layout` sets one. In a larger frame the switch
 * sits at the leading edge, vertically centered; it cannot draw smaller than its natural size.
 */
export function Switch({ onValueChange, ref, ...props }: SwitchProps) {
  const switchRef = useRef<NativeSwitch | null>(null);
  const latestOnValueChange = useRef(onValueChange);
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  useLayoutEffect(() => {
    latestOnValueChange.current = onValueChange;
  });

  // A toggle the parent does not accept leaves `value` unchanged, so restore it after each render.
  useLayoutEffect(() => {
    const view = switchRef.current;
    if (view !== null && view.value !== props.value) {
      view.value = props.value;
    }
  });

  const attachSwitch = useCallback((view: NativeSwitch | null) => {
    switchRef.current = view;
    if (view === null) {
      return;
    }
    const subscription = view.addOnValueChangeListener((value) => {
      try {
        latestOnValueChange.current?.(value);
      } finally {
        // Re-render even if the callback throws, so the effect above restores `value`.
        rerender();
      }
    });
    return () => {
      subscription.remove();
      switchRef.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => {
    const view = switchRef.current;
    if (view === null) {
      throw new Error("Switch native view is not mounted.");
    }
    return view;
  }, []);

  return <SwitchHost {...props} ref={attachSwitch} />;
}
