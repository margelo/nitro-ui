import { Label } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters } from "../ViewPropSetters";
import type { FontAsset } from "../types/FontAsset";
import type { SharedViewProps } from "./View";
import { processColor, type ColorValue } from "../ColorValue";

/** Content and typography options for {@linkcode Text}. */
export type TextProps = Omit<SharedViewProps, "children"> &
  Partial<Pick<Label,
    "text" | "fontSize" | "fontWeight" |
    "lineHeight" | "textAlign" | "numberOfLines" | "ellipsizeMode"
  >> & {
    /** Text color. Defaults to opaque black. */
    color?: ColorValue;
    children?: string | string[];
    /** Font face imported from a .ttf or .otf file. Omit to use the system font. */
    font?: FontAsset;
  };

interface TextInteraction {
  /** The `isUserInteractionEnabled` prop, if set. */
  explicit: boolean | undefined;
  hasGestures: boolean;
}

const textInteractions = new WeakMap<Label, TextInteraction>();

// UILabel ignores touches unless user interaction is enabled, so a Text with gestures enables it.
// An explicit isUserInteractionEnabled wins, in whichever order the two props are applied.
function updateInteraction(view: Label, change: Partial<TextInteraction>) {
  const current = textInteractions.get(view) ?? { explicit: undefined, hasGestures: false };
  const next: TextInteraction = { ...current, ...change };
  textInteractions.set(view, next);
  view.isUserInteractionEnabled = next.explicit ?? next.hasGestures;
}

export const Text = registerView(
  "Text",
  () => new Label(),
  {
    ...viewPropsSetters,
    text: (view, newText) => {
      view.text = newText;
    },
    children: (view, childrenAsText) => {
      let text = childrenAsText;
      if (Array.isArray(text)) {
        text = text.join('');
      }
      view.text = text;
    },
    color(view, value) { view.color = value === undefined ? 0x000000ff : processColor(value); },
    fontSize(view, value) { view.fontSize = value ?? 17; },
    fontWeight(view, value) { view.fontWeight = value ?? "regular"; },
    font(view, value) { view.font = value; },
    textAlign(view, value) { view.textAlign = value; },
    lineHeight(view, value) { view.lineHeight = value; },
    numberOfLines(view, value) { view.numberOfLines = value ?? 0; },
    ellipsizeMode(view, value) { view.ellipsizeMode = value ?? "tail"; },
    isUserInteractionEnabled(view, value) {
      updateInteraction(view, { explicit: value });
    },
    gestureRecognizers(view, propValue) {
      updateInteraction(view, { hasGestures: propValue != null });
      // super:
      viewPropsSetters.gestureRecognizers?.(view, propValue)
    },
  },
);
