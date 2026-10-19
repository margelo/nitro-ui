import { Label } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters } from "../ViewPropSetters";
import type { ViewProps } from "./View";

export type TextProps = Omit<ViewProps, "children"> &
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
  },
);
