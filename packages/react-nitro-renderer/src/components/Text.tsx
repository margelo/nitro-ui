import { Label } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters } from "../ViewPropSetters";
import type { ViewProps } from "./View";

export type TextProps = Omit<ViewProps<number>, "children"> &
  Pick<Label, "text"> & {
    children?: string | string[];
  };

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
    gestureRecognizers(view, propValue) {
      const enableInteractions = propValue !== undefined && propValue != null
      // UILabel has gesture recognizers but its user interaction must be enabled explicitly
      view.isUserInteractionEnabled = enableInteractions
      // super:
      viewPropsSetters.gestureRecognizers?.(view, propValue)
    },
  },
);
