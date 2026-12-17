import type { AccessibilityAction, AccessibilityCheckedState, View } from "./specs/View.nitro";
import type { AccessibilityActionEvent, AccessibilityProps } from "./types/AccessibilityProps";

export function toCheckedState(checked: AccessibilityProps["aria-checked"]): AccessibilityCheckedState | undefined {
  if (checked === undefined) {
    return undefined;
  }
  if (checked === "mixed") {
    return "mixed";
  }
  return checked ? "checked" : "unchecked";
}

function areActionsEqual(
  actions: readonly AccessibilityAction[] | undefined,
  previousActions: readonly AccessibilityAction[] | undefined,
): boolean {
  if (actions === previousActions) {
    return true;
  }
  if (actions === undefined || previousActions === undefined || actions.length !== previousActions.length) {
    return false;
  }
  return actions.every((action, index) => {
    const previousAction = previousActions[index];
    return previousAction !== undefined && action.name === previousAction.name && action.label === previousAction.label;
  });
}

/** Compares actions by name and label, so an inline array only calls native when it changes. */
export function applyAccessibilityActions(
  view: View,
  actions: readonly AccessibilityAction[] | undefined,
  previousActions: readonly AccessibilityAction[] | undefined,
): void {
  if (areActionsEqual(actions, previousActions)) {
    return;
  }
  view.accessibilityActions = actions?.map(action => ({ name: action.name, label: action.label }));
}

type AccessibilityActionHandler = (event: AccessibilityActionEvent) => void;

// Each view gets one native callback that calls the latest handler, so an inline handler doesn't
// call native on every render.
const accessibilityActionHandlers = new WeakMap<View, { handler: AccessibilityActionHandler }>();

export function applyAccessibilityActionHandler(view: View, handler: AccessibilityActionHandler | undefined): void {
  const slot = accessibilityActionHandlers.get(view);
  if (handler === undefined) {
    clearAccessibilityActionHandler(view);
    return;
  }
  if (slot !== undefined) {
    slot.handler = handler;
    return;
  }
  const newSlot = { handler: handler };
  accessibilityActionHandlers.set(view, newSlot);
  view.onAccessibilityAction = (actionName) => {
    newSlot.handler({ actionName: actionName });
  };
}

/** Releases the native callback, which can capture the view through the handler. */
export function clearAccessibilityActionHandler(view: View): void {
  if (accessibilityActionHandlers.delete(view)) {
    view.onAccessibilityAction = undefined;
  }
}
