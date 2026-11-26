import { Label } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters } from "../ViewPropSetters";
import { useCallback, useMemo, type ComponentType, type RefAttributes } from "react";
import type { LabelSpan } from "../specs/Label.nitro";
import type { FontAsset } from "../types/FontAsset";
import type { ViewProps } from "./View";
import { processColor, type ColorValue } from "../ColorValue";

/** Content and typography options for {@linkcode Text}. */
export type TextProps = Omit<ViewProps<ColorValue>, "children"> &
  Partial<Pick<Label,
    "text" | "fontSize" | "fontWeight" |
    "selectable" | "lineHeight" | "numberOfLines" | "ellipsizeMode"
  >> & {
    /** Text color. Defaults to opaque black. */
    color?: ColorValue;
    children?: string | string[];
    /** Font face imported from a .ttf or .otf file. Omit to use the system font. */
    font?: FontAsset;
  };

export type TextHostProps = TextProps & { spans?: LabelSpan[] };

const TextHost = registerView(
  "Text",
  () => new Label(),
  {
    ...viewPropsSetters,
    spans(view, spans) { view.spans = spans; },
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
    selectable(view, value) { view.selectable = value ?? false; },
    fontSize(view, value) { view.fontSize = value ?? 17; },
    fontWeight(view, value) { view.fontWeight = value ?? "regular"; },
    font(view, value) { view.font = value; },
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

export const Text: ComponentType<TextProps & RefAttributes<Label>> = TextHost;

/** The text, styling and optional link for one range of a wrapping paragraph. */
export type TextSpan = Omit<LabelSpan, "color"> & { color?: ColorValue };

export type RichTextProps = Omit<TextProps, "text" | "children"> & {
  spans: readonly TextSpan[];
  /** Handles a link inside the app. Omit to use the system link action. */
  onLinkPress?: (href: string, spanIndex: number) => void;
};

export function RichText({ spans, onLinkPress, ...props }: RichTextProps) {
  const nativeSpans = useMemo(() => spans.map(span => {
    const color = span.color === undefined ? undefined : processColor(span.color);
    return { text: span.text, href: span.href, underline: span.underline, color: color };
  }), [spans]);
  const attach = useCallback((label: Label | null) => {
    if (label === null || onLinkPress === undefined) return;
    label.setOnLinkPress(spanIndex => {
      const href = spans[spanIndex]?.href;
      if (href !== undefined) onLinkPress(href, spanIndex);
    });
    return () => label.setOnLinkPress(undefined);
  }, [onLinkPress, spans]);
  return <TextHost {...props} spans={nativeSpans} ref={attach} />;
}
