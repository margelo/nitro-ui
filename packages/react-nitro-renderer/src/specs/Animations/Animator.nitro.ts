import { iOS, type HybridObject } from "nitro-modules";

export * from "#nitro/Animator";

@iOS({
    language: 'swift',
    implementation: {
        className: 'HybridAnimator'
    },
    allowInheritance: false,
})
export declare class Animator extends HybridObject {
    startAnimation(afterDelay?: number): void;
    pauseAnimation(): void;
    stopAnimation(withoutFinishing?: boolean): void;
}