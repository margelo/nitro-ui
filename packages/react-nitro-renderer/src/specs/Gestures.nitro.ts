import { iOS, type HybridObject } from "nitro-modules";
import type { View } from "./View.nitro";

export * from "#nitro/UIGestureRecognizer";
export * from "#nitro/UITapGestureRecognizer";

// https://developer.apple.com/documentation/uikit/uigesturerecognizer/state-swift.property
export enum UIGestureRecognizerState {
    Possible,
    Began,
    Changed,
    Ended,
    Cancelled,
    Failed,
}

@iOS({
    language: "swift",
    // implementation: {
    //     className: "HybridUIGestureRecognizer",
    // },
    allowInheritance: true,
    allowMultipleImplementations: true,
    protocolConformances: [{ protocol: "HybridUIGestureRecognizer" }],
})
export declare class UIGestureRecognizer extends HybridObject {
    readonly numberOfTouches: number;
    isEnabled: boolean;

    readonly state: UIGestureRecognizerState
    readonly view?: View
}

@iOS({
    language: "swift",
    implementation: {
        className: "HybridUITapGestureRecognizer",
    },
    allowInheritance: false,
})
export declare class UITapGestureRecognizer extends UIGestureRecognizer {
    public constructor(handleTap: (recognizer: UITapGestureRecognizer) => void);

    numberOfTapsRequired: number;
    numberOfTouchesRequired: number;
}