import { iOS } from "nitro-modules";
import type { GestureRecognizer } from "./GestureRecognizer.nitro";
import type { View } from "../View.nitro";

export * from "#nitro/PanGestureRecognizer";

export type Point = { x: number; y: number };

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
     * Interprets the pan gesture in the coordinate system of the specified view.
     */
    translation(inParent: View): Point;

    /**
     * Interprets the velocity of the pan gesture in the coordinate system of the specified view.
     */
    velocity(inParent: View): Point;

    onPan?: (recognizer: PanGestureRecognizer) => void
}