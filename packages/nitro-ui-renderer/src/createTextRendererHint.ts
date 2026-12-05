import { Platform } from "nitro-ui-core";
import type { View } from "./specs/View.nitro";
import type { ReconcilerProps } from "./types/NitroUIReconcilerHostConfig";

const DEFAULT_FONT_SIZE = 17;
// A second line adds at least one more line height, so anything below this is a single line.
const SINGLE_LINE_HEIGHT_FACTOR = 1.5;
const KEEP_DEFAULT = 'Set iosRenderer="label" to keep the default renderer and silence this hint.';
const MAX_QUOTED_LENGTH = 40;

type HintKind = "renderer" | "single-line";

type TrackedText = {
  props: ReconcilerProps;
  kind: HintKind;
  owner: string | undefined;
  /** Hints with the same key are reported once. */
  key: string;
};

/**
 * Suggests the `core-text` iOS renderer for a `Text` that renders a single line with the default one.
 * Development builds on iOS only. Each owner component is reported once per kind of hint.
 */
export function createTextRendererHint() {
  if (!__DEV__ || Platform.OS !== "ios") {
    return undefined;
  }
  const tracked = new Map<View, TrackedText>();
  const reported = new Set<string>();

  /** Remembers a `Text` that this commit created or updated. `fiber` is React's handle for it. */
  function track(view: View, props: ReconcilerProps, fiber: unknown) {
    tracked.delete(view);
    const kind = getHintKind(props);
    if (kind === undefined) {
      return;
    }
    const owner = getOwnerName(fiber, props.children);
    const key = `${kind}:${owner ?? ""}`;
    if (reported.has(key)) {
      return;
    }
    tracked.set(view, { props: props, kind: kind, owner: owner, key: key });
  }

  /** Reports the tracked `Text` views. Call it after layout, when their frames are final. */
  function report() {
    for (const [view, text] of tracked) {
      if (reported.has(text.key)) {
        continue;
      }
      const message = getMessage(view, text);
      if (message === undefined) {
        continue;
      }
      reported.add(text.key);
      console.warn(message);
    }
    tracked.clear();
  }

  return { track: track, report: report };
}

/** The hint a `Text` with these props can get, before its size is known. */
function getHintKind(props: ReconcilerProps): HintKind | undefined {
  if (props.iosRenderer !== undefined) {
    // The app chose a renderer for this Text.
    return undefined;
  }
  const lines = props.numberOfLines;
  if (lines === 1) {
    return "renderer";
  }
  if (lines === undefined || lines === 0) {
    return "single-line";
  }
  // The app set a higher line limit, so it expects this text to wrap.
  return undefined;
}

function getMessage(view: View, text: TrackedText): string | undefined {
  const subject = text.owner === undefined ? "A Text" : `A Text in ${text.owner}`;
  const content = getContent(text.props);
  if (text.kind === "renderer") {
    const quoted = content === undefined ? "" : ` (${quote(content)})`;
    return (
      `[Text] ${subject}${quoted} sets numberOfLines={1} with the default iOS renderer. ` +
      `Add iosRenderer="core-text" to measure and draw it faster on iOS. ${KEEP_DEFAULT}`
    );
  }
  if (content === undefined || !fitsOnOneLine(view, text.props, content)) {
    return undefined;
  }
  return (
    `[Text] ${subject} fits on one line: ${quote(content)}. ` +
    `If it never needs to wrap, set numberOfLines={1} and iosRenderer="core-text" ` +
    `to measure and draw it faster on iOS. ${KEEP_DEFAULT}`
  );
}

function quote(content: string): string {
  if (content.length <= MAX_QUOTED_LENGTH) {
    return JSON.stringify(content);
  }
  const start = content.slice(0, MAX_QUOTED_LENGTH);
  return JSON.stringify(`${start}...`);
}

function getContent(props: ReconcilerProps): string | undefined {
  const children = props.children;
  if (typeof children === "string") {
    return children;
  }
  if (Array.isArray(children)) {
    const parts: unknown[] = children;
    return parts.join("");
  }
  const text = props.text;
  if (typeof text === "string") {
    return text;
  }
  return undefined;
}

function fitsOnOneLine(view: View, props: ReconcilerProps, content: string): boolean {
  if (content.length === 0 || content.includes("\n")) {
    return false;
  }
  const verticalInset = getVerticalInset(props.layout);
  if (verticalInset === undefined) {
    return false;
  }
  const lineHeight = getPositiveNumber(props.lineHeight) ?? getPositiveNumber(props.fontSize) ?? DEFAULT_FONT_SIZE;
  const frame = view.getFrame();
  const contentHeight = frame.height - verticalInset;
  return contentHeight > 0 && contentHeight <= lineHeight * SINGLE_LINE_HEIGHT_FACTOR;
}

/** The padding and border above and below the text, or undefined when it depends on the parent's size. */
function getVerticalInset(layout: unknown): number | undefined {
  if (!isRecord(layout)) {
    return 0;
  }
  const top = layout.paddingTop ?? layout.paddingVertical ?? layout.padding ?? 0;
  const bottom = layout.paddingBottom ?? layout.paddingVertical ?? layout.padding ?? 0;
  const border = layout.borderWidth ?? 0;
  if (typeof top !== "number" || typeof bottom !== "number" || typeof border !== "number") {
    return undefined;
  }
  return top + bottom + border * 2;
}

function getPositiveNumber(value: unknown): number | undefined {
  if (typeof value === "number" && value > 0) {
    return value;
  }
  return undefined;
}

// React only sets these fields in development builds.
function getOwnerName(fiber: unknown, children: unknown): string | undefined {
  let owner = getOwner(fiber);
  if (children !== undefined) {
    // A component that hands its own children to the Text is a wrapper around it.
    // The component that renders the wrapper is the one that can change the props.
    let next = getOwner(owner);
    while (next !== undefined && isRecord(owner) && isRecord(owner.memoizedProps) && owner.memoizedProps.children === children) {
      owner = next;
      next = getOwner(owner);
    }
  }
  if (owner === undefined) {
    return undefined;
  }
  return getComponentName(owner.type) ?? getNonEmptyString(owner.name);
}

function getOwner(fiber: unknown): Record<string, unknown> | undefined {
  if (!isRecord(fiber)) {
    return undefined;
  }
  const owner = fiber._debugOwner;
  return isRecord(owner) ? owner : undefined;
}

function getComponentName(type: unknown): string | undefined {
  if (typeof type === "function") {
    if ("displayName" in type) {
      const displayName = getNonEmptyString(type.displayName);
      if (displayName !== undefined) {
        return displayName;
      }
    }
    return getNonEmptyString(type.name);
  }
  if (!isRecord(type)) {
    return undefined;
  }
  // memo() and forwardRef() wrap the component function.
  return getNonEmptyString(type.displayName) ?? getComponentName(type.type) ?? getComponentName(type.render);
}

function getNonEmptyString(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
