import { Android, iOS } from "nitro-core";
import type { GestureRecognizer, GestureShouldBegin } from "./GestureRecognizer.nitro";
import type { View } from "../View.nitro";

export * from "#nitro/LongPressGestureRecognizer";

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridLongPressGestureRecognizer' },
})
@iOS({
    language: "swift",
    implementation: {
        className: "HybridLongPressGestureRecognizer",
    },
    allowInheritance: false,
})
export declare class LongPressGestureRecognizer extends GestureRecognizer {
    public constructor();

    /** The minimum press duration in seconds. Defaults to 0.5. */
    minimumPressDuration: number;
    /** The maximum movement in points before recognition fails. Defaults to 10. */
    allowableMovement: number;
    /** The number of full taps required before the final press. Defaults to 0. */
    numberOfTapsRequired: number;
    numberOfTouchesRequired: number;

    gestureRecognizerShouldBegin?: GestureShouldBegin<LongPressGestureRecognizer>;

    /** Called when the long press begins, changes, ends, or is cancelled, with the attached view. */
    onLongPress?: (recognizer: LongPressGestureRecognizer, view: View) => void;
}
