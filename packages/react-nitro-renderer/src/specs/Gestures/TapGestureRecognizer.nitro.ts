import { iOS } from "nitro-modules";
import type { GestureRecognizer } from "./GestureRecognizer.nitro";

export * from "#nitro/TapGestureRecognizer";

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

    onTap?: (recognizer: TapGestureRecognizer) => void
}