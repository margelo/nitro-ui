import { Android, iOS } from "nitro-core";
import type { GestureRecognizer } from "./GestureRecognizer.nitro";
import type { Point } from "./PanGestureRecognizer.nitro";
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

    /** Tap position in the attached view, in logical points. */
    readonly location: Point;

    /** Called when a tap is recognized, with the view the recognizer is attached to. */
    onTap?: (recognizer: TapGestureRecognizer, view: View) => void
}
