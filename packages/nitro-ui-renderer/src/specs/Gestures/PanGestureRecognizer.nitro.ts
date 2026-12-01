import { Android, iOS } from "nitro-core";
import type { GestureRecognizer } from "./GestureRecognizer.nitro";
import type { View } from "../View.nitro";

export * from "#nitro/PanGestureRecognizer";

export type Point = { x: number; y: number };

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridPanGestureRecognizer' },
})
@iOS({
    language: "swift",
    implementation: {
        className: "HybridPanGestureRecognizer",
    },
    allowInheritance: false,
})
export declare class PanGestureRecognizer extends GestureRecognizer {
    public constructor();

    maximumNumberOfTouches: number;
    minimumNumberOfTouches: number;

    /**
     * Keeps this pan running while an enclosing scroll view scrolls with the same touch.
     * By default a pan that begins takes the touch, so the scroll view stops scrolling.
     * @default false
     */
    simultaneousWithScrolling: boolean;

    /**
     * Interprets the pan gesture in the coordinate system of the specified view.
     */
    translation(inParent: View): Point;

    /**
     * Interprets the velocity of the pan gesture in the coordinate system of the specified view.
     */
    velocity(inParent: View): Point;

    onPan?: (recognizer: PanGestureRecognizer) => void
}