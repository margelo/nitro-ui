import type { HybridObject } from "nitro-modules";
import type { View } from './View.nitro'
import type { Label } from './Label.nitro'

export declare class UIManager extends HybridObject<{ ios: "swift"}> {
    createView(): View
    createLabel(): Label
}
