import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { ViewProps } from "./View";
import type { Label } from "../specs/Label.nitro";
// As we inherit prop setters from view we have to make sure its registerView is called first:
import "./View";

export type TextProps = Omit<ViewProps, "children"> &
  Pick<Label, "text"> & {
    children?: string;
  };

export const Text = registerView(
  "Text",
  () => uiManager.createLabel(),
  {
    text: (view, newText) => {
      view.text = newText;
    },
    children: (view, childrenAsText) => {
      view.text = childrenAsText;
    },
  },
  "View",
);
