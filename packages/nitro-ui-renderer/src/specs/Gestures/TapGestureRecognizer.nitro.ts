import { Android, iOS } from "nitro-core";
import type { GestureRecognizer, GestureShouldBegin } from "./GestureRecognizer.nitro";
import type { View } from "../View.nitro";

export * from "#nitro/TapGestureRecognizer";

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridTapGestureRecognizer' },
})
@iOS({
    language: "swift",
    implementation: {
        className: "HybridTapGestureRecognizer",
    },
    allowInheritance: false,
})
export declare class TapGestureRecognizer extends GestureRecognizer {
    public constructor();

    numberOfTapsRequired: number;
    numberOfTouchesRequired: number;

    gestureRecognizerShouldBegin?: GestureShouldBegin<TapGestureRecognizer>;

    /** Called when a tap is recognized, with the view the recognizer is attached to. */
    onTap?: (recognizer: TapGestureRecognizer, view: View) => void
}
