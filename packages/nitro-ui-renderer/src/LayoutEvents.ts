import type { Frame } from "./specs/Frame";
import type { View } from "./specs/View.nitro";

/** Props every view takes to observe its layout. */
export interface LayoutEventProps {
  /**
   * Called with the view's frame once a layout pass first places it, and after each layout pass that changes it.
   * The frame is in the parent's coordinates, as `getFrame()` returns it, so transforms don't change it.
   * It runs after the React commit that caused the layout pass has finished. State it sets renders and lays out
   * before the next frame, so the screen never shows the layout from before the call.
   */
  onLayout?: (frame: Frame) => void;
}

type LayoutListener = NonNullable<LayoutEventProps["onLayout"]>;

/**
 * Runs listeners for the views of one React root. It is that root's renderer's `flushSync`, so state a listener sets
 * gets the sync priority of the root's reconciler and renders before control goes back to the platform.
 */
export type LayoutFlush = (dispatch: () => void) => void;

interface LayoutSubscription {
  listener: LayoutListener;
  flush: LayoutFlush;
  /** The frame last reported, or undefined before the first report. */
  frame: Frame | undefined;
}

// Only views with an `onLayout` prop are here, so other views cost nothing after a layout pass.
const subscriptions = new Map<View, LayoutSubscription>();
let isDispatchScheduled = false;

function isLayoutListener(value: unknown): value is LayoutListener {
  return typeof value === "function";
}

/** Applies a view's `onLayout` prop. A new function for the same view keeps the last reported frame. */
export function setLayoutListener(view: View, listener: unknown, flush: LayoutFlush): void {
  if (!isLayoutListener(listener)) {
    subscriptions.delete(view);
    return;
  }
  const subscription = subscriptions.get(view);
  if (subscription === undefined) {
    subscriptions.set(view, { listener: listener, flush: flush, frame: undefined });
  } else {
    subscription.listener = listener;
  }
}

export function removeLayoutListener(view: View): void {
  subscriptions.delete(view);
}

/**
 * Call after a layout pass. Reports changed frames in a microtask, after the React commit that runs the layout pass
 * has finished, so a listener can update state. The renders that state causes, and the layout passes and reports
 * after them, run in later microtasks of the same task.
 */
export function scheduleLayoutEvents(): void {
  if (isDispatchScheduled || subscriptions.size === 0) {
    return;
  }
  isDispatchScheduled = true;
  queueMicrotask(dispatchLayoutEvents);
}

function dispatchLayoutEvents(): void {
  isDispatchScheduled = false;
  // Read every frame from this layout pass before a listener re-renders and moves views. A change that re-render
  // causes is reported after its own layout pass.
  const changes = new Map<LayoutFlush, Array<{ listener: LayoutListener; frame: Frame }>>();
  for (const [view, subscription] of subscriptions) {
    const frame = view.getFrame();
    const previous = subscription.frame;
    if (
      previous !== undefined &&
      previous.x === frame.x &&
      previous.y === frame.y &&
      previous.width === frame.width &&
      previous.height === frame.height
    ) {
      continue;
    }
    subscription.frame = frame;
    const reports = changes.get(subscription.flush);
    const report = { listener: subscription.listener, frame: frame };
    if (reports === undefined) {
      changes.set(subscription.flush, [report]);
    } else {
      reports.push(report);
    }
  }
  let failed = false;
  let firstError: unknown;
  for (const [flush, reports] of changes) {
    flush(() => {
      // One failing listener doesn't keep the others from their frames.
      for (const { listener, frame } of reports) {
        try {
          listener(frame);
        } catch (error) {
          if (!failed) {
            failed = true;
            firstError = error;
          }
        }
      }
    });
  }
  if (failed) {
    throw firstError;
  }
}
