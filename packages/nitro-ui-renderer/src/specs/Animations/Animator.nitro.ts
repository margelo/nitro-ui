import { Android, iOS, type HybridObject } from "nitro-core";

export * from "#nitro/Animator";

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridAnimator' },
})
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
    /**
     * Stops the animation. By default the views jump to the values set in the changes callback. Pass `true` to leave
     * them where they are.
     */
    stopAnimation(withoutFinishing?: boolean): void;
    /**
     * Calls `completion` once when the animation ends. `finished` is `true` when it ran to the end and `false` when
     * `stopAnimation` stopped it. A completion added after the animation ended is called right away.
     */
    addCompletion(completion: (finished: boolean) => void): void;
}