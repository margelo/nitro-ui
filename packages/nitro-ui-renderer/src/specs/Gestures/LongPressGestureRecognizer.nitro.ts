import { Android, iOS } from "nitro-core";
import type { GestureRecognizer } from "./GestureRecognizer.nitro";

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

    /**
     * Lets an enclosing scroll view scroll with a touch that starts on this view. Once it starts scrolling, the
     * press is cancelled, so a drag never ends as a press. Android scroll views already take over a press this way.
     * @default false
     */
    simultaneousWithScrolling: boolean;

    /** Called when the long press begins, changes, ends, or is cancelled. */
    onLongPress?: (recognizer: LongPressGestureRecognizer) => void;
}
