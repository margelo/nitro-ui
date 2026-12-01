import { Android, iOS, type HybridObject } from "nitro-core";
import type { View } from "../View.nitro";
import type { GestureRecognizerState } from "./GestureRecognizerState";

export * from "#nitro/GestureRecognizer";
export { GestureRecognizerState } from "./GestureRecognizerState";

/**
 * A gesture that can be attached to a {@linkcode View}.
 *
 * Detaching preserves its callback so the gesture can be reattached. Call the
 * inherited `dispose()` when permanently finished with a gesture to detach it
 * and release its callback. Disposed gestures cannot be used again.
 *
 * @example
 * ```ts
 * const gesture = new TapGestureRecognizer();
 * gesture.onTap = onTap;
 * view.setGestureRecognizers([gesture]);
 * // Once this gesture is permanently finished:
 * gesture.dispose();
 * ```
 *
 * @see {@linkcode View.setGestureRecognizers}
 */
@Android({
  language: 'kotlin',
  allowMultipleImplementations: true,
  allowInheritance: true,
})
@iOS({
    language: "swift",
    allowInheritance: true,
    allowMultipleImplementations: true,
    protocolConformances: [{ protocol: "HybridGestureRecognizer" }],
})
export declare class GestureRecognizer extends HybridObject {
    readonly numberOfTouches: number;
    isEnabled: boolean;

    readonly state: GestureRecognizerState
}
