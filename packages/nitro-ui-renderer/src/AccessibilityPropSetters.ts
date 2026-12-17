import type { AccessibilityCheckedState } from "./specs/View.nitro";
import type { AccessibilityProps } from "./types/AccessibilityProps";

export function toCheckedState(checked: AccessibilityProps["aria-checked"]): AccessibilityCheckedState | undefined {
  if (checked === undefined) {
    return undefined;
  }
  if (checked === "mixed") {
    return "mixed";
  }
  return checked ? "checked" : "unchecked";
}
