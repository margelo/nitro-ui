import { iOS, type HybridObject } from "nitro-modules";

export * from "#nitro/GestureRecognizer";

// https://developer.apple.com/documentation/uikit/uigesturerecognizer/state-swift.property
export enum GestureRecognizerState {
    Possible,
    Began,
    Changed,
    Ended,
    Cancelled,
    Failed,
}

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
