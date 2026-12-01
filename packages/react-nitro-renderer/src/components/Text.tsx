import { Label } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters } from "../ViewPropSetters";
import { processColor } from "../ColorValue";

export type { TextProps } from "../types/ComponentProps";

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
    gestureRecognizers(view, propValue) {
      const enableInteractions = propValue !== undefined && propValue != null
      // UILabel has gesture recognizers but its user interaction must be enabled explicitly
      view.isUserInteractionEnabled = enableInteractions
      // super:
      viewPropsSetters.gestureRecognizers?.(view, propValue)
    },
  },
);
