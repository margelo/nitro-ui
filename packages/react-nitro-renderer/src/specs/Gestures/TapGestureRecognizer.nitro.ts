import { Android, iOS } from "nitro-core";
import type { GestureRecognizer } from "./GestureRecognizer.nitro";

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

    onTap?: (recognizer: TapGestureRecognizer) => void
}