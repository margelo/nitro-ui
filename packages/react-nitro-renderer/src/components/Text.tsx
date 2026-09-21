import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { Label } from "../specs/Label.nitro";

export const Text = registerView<
  Label & {
    children?: string;
  }
>("Text", () => uiManager.createLabel(), {
  text: (view, newText) => {
    view.text = newText
  },
  children: (view, childrenAsText) => {
    view.text = childrenAsText
  }
});
